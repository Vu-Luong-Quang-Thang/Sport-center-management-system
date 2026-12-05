namespace SmartGym.Application.Bookings;

using SmartGym.Application.Common.Exceptions;

public sealed class BookingService(
    IClassBookingRepository repository,
    IMembershipAccessReader membershipAccess)
{
    public async Task<BookingResult> BookAsync(
        Guid memberId,
        Guid classId,
        Guid? subscriptionId,
        CancellationToken cancellationToken)
    {
        if (memberId == Guid.Empty || classId == Guid.Empty)
            throw new ValidationException("Member and class identifiers are required.");

        var classSport = await repository.GetClassSportAsync(classId, cancellationToken);
        if (classSport is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        if (classSport.SportId is null)
            return new BookingResult(BookingOutcome.ClassUnavailable, classId);

        if (!await membershipAccess.HasActiveAccessAsync(memberId, classSport.SportId.Value, subscriptionId, cancellationToken))
            throw new ConflictException("An active membership covering this sport is required.");

        return await repository.BookAsync(memberId, classId, subscriptionId, cancellationToken);
    }

    public Task<BookingResult> CancelAsync(
        Guid memberId,
        Guid classId,
        CancellationToken cancellationToken)
    {
        if (memberId == Guid.Empty || classId == Guid.Empty)
            throw new ValidationException("Member and class identifiers are required.");

        return repository.CancelAsync(memberId, classId, cancellationToken);
    }
}
