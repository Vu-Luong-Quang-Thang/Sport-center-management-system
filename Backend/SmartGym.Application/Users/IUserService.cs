namespace SmartGym.Application.Users;

public interface IUserService
{
    Task<UserProfileResponse> GetMyProfileAsync(CancellationToken cancellationToken = default);
    Task<UserProfileResponse> UpdateMyProfileAsync(UpdateMyProfileRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserProfileResponse>> GetDirectoryAsync(CancellationToken cancellationToken = default);
    Task<UserProfileResponse> GetUserAsync(Guid userId, CancellationToken cancellationToken = default);
    Task UpdateRoleAsync(Guid userId, UpdateUserRoleRequest request, CancellationToken cancellationToken = default);
    Task UpdateStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default);
    Task<UserProfileResponse> UpdateManagedUserProfileAsync(Guid userId, UpdateMyProfileRequest request, CancellationToken cancellationToken = default);
    Task DeactivateUserAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<UserProfileResponse> CreateStaffAccountAsync(CreateStaffAccountRequest request, CancellationToken cancellationToken = default);
}
