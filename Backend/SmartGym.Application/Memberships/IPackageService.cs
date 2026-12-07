namespace SmartGym.Application.Memberships;

public interface IPackageService
{
    Task<IReadOnlyList<PackageResponse>> GetPackagesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PackageResponse>> GetAllPackagesForManagementAsync(CancellationToken cancellationToken = default);
    Task<PackageResponse> GetPackageAsync(string id, CancellationToken cancellationToken = default);
    Task<PackageResponse> CreatePackageAsync(PackageWriteRequest request, CancellationToken cancellationToken = default);
    Task<PackageResponse> UpdatePackageAsync(string id, PackageWriteRequest request, CancellationToken cancellationToken = default);
    Task<PackageResponse> SuspendPackageAsync(string id, CancellationToken cancellationToken = default);
    Task<PackageResponse> ReactivatePackageAsync(string id, CancellationToken cancellationToken = default);
    Task<PackageDeleteResult> DeletePackageAsync(string id, CancellationToken cancellationToken = default);
}
