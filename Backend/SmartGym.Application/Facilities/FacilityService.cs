using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Facilities;

public sealed class FacilityService(
    IFacilityRepository facilities,
    TimeProvider? timeProvider = null) : IFacilityService
{
    private const string DefaultAddress = "Chưa cập nhật";
    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;

    public async Task<IReadOnlyList<FacilityResponse>> GetFacilitiesAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var items = await facilities.GetAllAsync(includeInactive, cancellationToken);
        return items.Select(Map).ToArray();
    }

    public async Task<FacilityResponse> GetFacilityAsync(
        Guid id,
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(id, includeInactive, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở / phòng tập.");
        return Map(facility);
    }

    public async Task<FacilityResponse> CreateFacilityAsync(
        FacilityWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var name = NormalizeRequiredName(request.Name);
        var hotline = NormalizeHotline(request.Hotline);
        var normalizedLower = name.ToLowerInvariant();

        if (await facilities.NameExistsAsync(normalizedLower, excludeFacilityId: null, cancellationToken))
        {
            throw new ConflictException($"Cơ sở '{name}' đã tồn tại.");
        }

        var facility = new Facility
        {
            Id = Guid.NewGuid(),
            Name = name,
            Address = string.IsNullOrWhiteSpace(request.Address) ? DefaultAddress : request.Address.Trim(),
            Hotline = hotline,
            ImageUrl = NormalizeOptional(request.ImageUrl),
            Status = request.IsActive ?? true
        };

        await facilities.AddAsync(facility, cancellationToken);
        return Map(facility);
    }

    public async Task<FacilityResponse> UpdateFacilityAsync(
        Guid id,
        FacilityWriteRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        var facility = await facilities.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở / phòng tập.");

        var name = NormalizeRequiredName(request.Name);
        var hotline = NormalizeHotline(request.Hotline);
        var normalizedLower = name.ToLowerInvariant();

        if (await facilities.NameExistsAsync(normalizedLower, excludeFacilityId: id, cancellationToken))
        {
            throw new ConflictException($"Cơ sở '{name}' đã tồn tại.");
        }

        var nextStatus = request.IsActive ?? facility.Status;
        if (facility.Status && !nextStatus)
        {
            await EnsureNoFutureActiveClassesAsync(id, cancellationToken);
        }

        facility.Name = name;
        if (request.Address is not null)
        {
            facility.Address = string.IsNullOrWhiteSpace(request.Address) ? DefaultAddress : request.Address.Trim();
        }

        facility.Hotline = hotline;
        facility.ImageUrl = NormalizeOptional(request.ImageUrl);
        facility.Status = nextStatus;

        await facilities.SaveChangesAsync(cancellationToken);
        return Map(facility);
    }

    public async Task<FacilityResponse> DeactivateFacilityAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở / phòng tập.");

        if (!facility.Status)
        {
            return Map(facility);
        }

        await EnsureNoFutureActiveClassesAsync(id, cancellationToken);

        facility.Status = false;
        await facilities.SaveChangesAsync(cancellationToken);
        return Map(facility);
    }

    public async Task<FacilityResponse> ReactivateFacilityAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở / phòng tập.");

        if (!facility.Status)
        {
            facility.Status = true;
            await facilities.SaveChangesAsync(cancellationToken);
        }

        return Map(facility);
    }

    public async Task<FacilityDeleteResult> DeleteFacilityAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var facility = await facilities.GetByIdAsync(id, includeInactive: true, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cơ sở / phòng tập.");

        await EnsureNoFutureActiveClassesAsync(id, cancellationToken);

        if (await facilities.HasAnyReferencesAsync(id, cancellationToken))
        {
            if (facility.Status)
            {
                facility.Status = false;
                await facilities.SaveChangesAsync(cancellationToken);
            }

            return new FacilityDeleteResult(facility.Id, SoftDisabled: true);
        }

        await facilities.DeleteAsync(facility, cancellationToken);
        return new FacilityDeleteResult(facility.Id, SoftDisabled: false);
    }

    private async Task EnsureNoFutureActiveClassesAsync(Guid facilityId, CancellationToken cancellationToken)
    {
        var nowUtc = _timeProvider.GetUtcNow();
        if (await facilities.HasFutureActiveClassesAsync(facilityId, nowUtc, cancellationToken))
        {
            throw new ConflictException("Không thể vô hiệu hóa hoặc xóa cơ sở vì vẫn còn lớp học sắp diễn ra tại đây.");
        }
    }

    private static string NormalizeRequiredName(string? name)
    {
        var trimmed = name?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new ArgumentException("Tên cơ sở không được để trống.");
        }

        if (trimmed.Length > 200)
        {
            throw new ArgumentException("Tên cơ sở không được vượt quá 200 ký tự.");
        }

        return trimmed;
    }

    private static string? NormalizeHotline(string? hotline)
    {
        var trimmed = NormalizeOptional(hotline);
        if (trimmed is not null && trimmed.Length > 50)
        {
            throw new ArgumentException("Số hotline không được vượt quá 50 ký tự.");
        }

        return trimmed;
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static FacilityResponse Map(Facility facility) => new(
        facility.Id,
        facility.Name,
        string.IsNullOrWhiteSpace(facility.Address) ? DefaultAddress : facility.Address,
        facility.Hotline,
        facility.ImageUrl,
        facility.Status);
}
