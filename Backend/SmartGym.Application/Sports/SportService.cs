using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Sports;

public sealed class SportService(
    ISportRepository sports,
    TimeProvider? timeProvider = null) : ISportService
{
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<SportResponse>> GetSportsAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var items = await sports.GetAllAsync(includeInactive, cancellationToken);
        return items.Select(Map).ToArray();
    }

    public async Task<SportResponse> GetSportAsync(
        Guid id,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(id, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");
        return Map(sport);
    }

    public async Task<SportPricingResponse> GetSportPricingAsync(
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(sportId, includeInactive: false, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao đang hoạt động.");

        var packages = await sports.GetActiveSportPackagesAsync(sportId, cancellationToken);
        var items = packages.Select(p => new SportPricingPackageResponse(
            p.Id,
            p.Name,
            p.PackageType,
            p.Tagline,
            p.MonthlyPrice,
            p.YearlyPrice,
            p.Description)).ToArray();

        return new SportPricingResponse(sport.Id, sport.Name, items);
    }

    public async Task<SportResponse> CreateSportAsync(
        SportWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var name = NormalizeRequiredName(request.Name);
        var normalizedLower = name.ToLowerInvariant();

        if (await sports.NameExistsAsync(normalizedLower, excludeSportId: null, cancellationToken))
        {
            throw new ConflictException($"Bộ môn '{name}' đã tồn tại.");
        }

        var requiresPrivate = request.RequiresPrivateClass ?? false;
        var supportsPrivate = requiresPrivate || (request.SupportsPrivateClass ?? false);

        var sport = new Sport
        {
            Id = Guid.NewGuid(),
            Name = name,
            Description = NormalizeOptional(request.Description),
            ImageUrl = NormalizeOptional(request.ImageUrl),
            Status = request.IsActive ?? true,
            SupportsPrivateClass = supportsPrivate,
            RequiresPrivateClass = requiresPrivate
        };

        await sports.AddAsync(sport, cancellationToken);
        return Map(sport);
    }

    public async Task<SportResponse> UpdateSportAsync(
        Guid id,
        SportWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var sport = await sports.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");

        var name = NormalizeRequiredName(request.Name);
        var normalizedLower = name.ToLowerInvariant();

        if (await sports.NameExistsAsync(normalizedLower, excludeSportId: id, cancellationToken))
        {
            throw new ConflictException($"Bộ môn '{name}' đã tồn tại.");
        }

        var nextStatus = request.IsActive ?? sport.Status;
        if (sport.Status && !nextStatus)
        {
            await EnsureNoFutureActiveClassesAsync(id, cancellationToken);
        }

        var requiresPrivate = request.RequiresPrivateClass ?? sport.RequiresPrivateClass;
        var supportsPrivate = requiresPrivate || (request.SupportsPrivateClass ?? sport.SupportsPrivateClass);

        sport.Name = name;
        sport.Description = NormalizeOptional(request.Description);
        sport.ImageUrl = NormalizeOptional(request.ImageUrl);
        sport.Status = nextStatus;
        sport.SupportsPrivateClass = supportsPrivate;
        sport.RequiresPrivateClass = requiresPrivate;

        await sports.SaveChangesAsync(cancellationToken);
        return Map(sport);
    }

    public async Task<SportResponse> DeactivateSportAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");

        if (!sport.Status)
        {
            return Map(sport);
        }

        await EnsureNoFutureActiveClassesAsync(id, cancellationToken);

        sport.Status = false;
        await sports.SaveChangesAsync(cancellationToken);
        return Map(sport);
    }

    public async Task<SportResponse> ReactivateSportAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");

        if (!sport.Status)
        {
            sport.Status = true;
            await sports.SaveChangesAsync(cancellationToken);
        }

        return Map(sport);
    }

    public async Task<SportDeleteResult> DeleteSportAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var sport = await sports.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ môn thể thao.");

        await EnsureNoFutureActiveClassesAsync(id, cancellationToken);

        if (await sports.HasAnyReferencesAsync(id, cancellationToken))
        {
            if (sport.Status)
            {
                sport.Status = false;
                await sports.SaveChangesAsync(cancellationToken);
            }

            return new SportDeleteResult(sport.Id, SoftDisabled: true);
        }

        await sports.DeleteAsync(sport, cancellationToken);
        return new SportDeleteResult(sport.Id, SoftDisabled: false);
    }

    private async Task EnsureNoFutureActiveClassesAsync(Guid sportId, CancellationToken cancellationToken)
    {
        var nowUtc = _timeProvider.GetUtcNow();
        if (await sports.HasFutureActiveClassesAsync(sportId, nowUtc, cancellationToken))
        {
            throw new ConflictException("Không thể vô hiệu hóa hoặc xóa bộ môn vì vẫn còn lớp học sắp diễn ra.");
        }
    }

    private static string NormalizeRequiredName(string? name)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new ArgumentException("Tên bộ môn không được để trống.");
        }

        if (trimmed.Length > 200)
        {
            throw new ArgumentException("Tên bộ môn không được vượt quá 200 ký tự.");
        }

        return trimmed;
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    internal static SportResponse Map(Sport sport) => new(
        sport.Id,
        sport.Name,
        sport.Description,
        sport.ImageUrl,
        sport.Status,
        sport.SupportsPrivateClass,
        sport.RequiresPrivateClass);
}
