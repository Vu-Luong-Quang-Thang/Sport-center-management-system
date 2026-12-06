namespace SmartGym.Application.Memberships;

public interface IFrontDeskRegistrationService
{
    Task<FrontDeskRegistrationResponse> RegisterAsync(FrontDeskRegistrationRequest request, CancellationToken cancellationToken = default);
}
