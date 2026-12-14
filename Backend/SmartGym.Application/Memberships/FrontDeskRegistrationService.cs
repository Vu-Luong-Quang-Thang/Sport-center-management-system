using System.Net.Mail;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Users;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;

namespace SmartGym.Application.Memberships;

public sealed class FrontDeskRegistrationService(
    IUserRepository users,
    IPackageRepository packages,
    IFrontDeskRegistrationRepository registrations,
    ICurrentUserService currentUser) : IFrontDeskRegistrationService
{
    public async Task<FrontDeskRegistrationResponse> RegisterAsync(
        FrontDeskRegistrationRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        EnsureReceptionAccess();

        var fullName = request.FullName?.Trim();
        var phone = request.PhoneNumber?.Trim();
        var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(fullName)) throw new ArgumentException("Họ tên không được để trống.");
        if (string.IsNullOrWhiteSpace(phone)) throw new ArgumentException("Số điện thoại không được để trống.");
        if (email is null) throw new ArgumentException("Email bắt buộc để hội viên đặt mật khẩu lần đầu.");
        try { _ = new MailAddress(email); }
        catch (FormatException) { throw new ArgumentException("Email không hợp lệ."); }
        if (await users.EmailInUseAsync(email, Guid.Empty, cancellationToken))
            throw new ConflictException("Email đã được sử dụng.");
        if (await users.PhoneInUseAsync(phone, Guid.Empty, cancellationToken))
            throw new ConflictException("Số điện thoại đã được sử dụng.");
        if (request.DateOfBirth is { } dob && dob.Date > DateTime.UtcNow.Date)
            throw new ArgumentException("Ngày sinh không thể nằm trong tương lai.");

        var packageId = request.PackageId?.Trim();
        if (string.IsNullOrWhiteSpace(packageId)) throw new ArgumentException("PackageId không được để trống.");
        var package = await packages.GetByIdAsync(packageId, cancellationToken: cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy gói hoặc gói đã ngừng mở bán.");
        var role = await users.GetRoleByNameAsync(RoleNames.Member, cancellationToken)
            ?? throw new NotFoundException("Role member chưa được khai báo trong database.");

        var member = new User
        {
            RoleId = role.Id,
            Role = role,
            FullName = fullName,
            Email = email,
            PhoneNumber = phone,
            DateOfBirth = request.DateOfBirth?.Date,
            Gender = Normalize(request.Gender),
            EmergencyContact = Normalize(request.EmergencyContact),
            Address = Normalize(request.Address),
            Status = true,
            CreatedAt = DateTime.UtcNow,
            MemberCode = $"MEM-{Guid.NewGuid():N}"[..16].ToUpperInvariant()
        };
        var subscription = SubscriptionFactory.Create(package, member.Id, request.BillingPeriod ?? "monthly", request.PaymentMethod, CenterTime.ToLocal(DateTime.UtcNow).Date, request.Quantity);
        subscription.Sports = package.Sports.Select(x => new SubscriptionSport
        {
            SubscriptionId = subscription.Id,
            SportId = x.SportId
        }).ToList();
        var audit = new AuditLog
        {
            ActorId = currentUser.UserId,
            Action = "front_desk.member_registered",
            EntityType = "user",
            EntityId = member.Id,
            NewValue = System.Text.Json.JsonSerializer.Serialize(new
            {
                member.MemberCode,
                subscriptionId = subscription.Id
            })
        };

        await registrations.RegisterAtomicallyAsync(member, subscription, audit, cancellationToken);
        subscription.Package = package;
        return new FrontDeskRegistrationResponse(member.Id, member.MemberCode!, member.FullName, new SubscriptionResponse(
            subscription.Id, subscription.UserId, subscription.PackageId, package.Name,
            subscription.BillingPeriod, subscription.TotalAmount, subscription.Quantity,
            subscription.ChangeType, subscription.CreditApplied, subscription.PaymentMethod,
            subscription.PaymentStatus, subscription.StartDate, subscription.EndDate,
            subscription.AutoRenew, false));
    }

    private void EnsureReceptionAccess()
    {
        if (currentUser.UserId is null)
            throw new UnauthorizedAppException("Không xác định được nhân viên hiện tại.");
        if (!string.Equals(currentUser.Role, RoleNames.Receptionist, StringComparison.OrdinalIgnoreCase)
            && !string.Equals(currentUser.Role, RoleNames.CenterManager, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenException("Chỉ lễ tân hoặc quản lý trung tâm được đăng ký hội viên tại quầy.");
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
