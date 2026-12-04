namespace SmartGym.Application.Bookings;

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
            throw new ArgumentException("Member and class identifiers are required.");

        var sportId = await repository.GetClassSportIdAsync(classId, cancellationToken);
        if (sportId is null)
            return new BookingResult(BookingOutcome.ClassNotFound, classId);

        if (!await membershipAccess.HasActiveAccessAsync(memberId, sportId.Value, subscriptionId, cancellationToken))
            throw new BookingRuleException("An active membership covering this sport is required.");

        if (await repository.HasScheduleConflictAsync(memberId, classId, cancellationToken))
            throw new BookingRuleException("The class conflicts with the member's current schedule.");

        return await repository.BookAsync(memberId, classId, subscriptionId, cancellationToken);
    }

    public Task<BookingResult> CancelAsync(
        Guid memberId,
        Guid classId,
        CancellationToken cancellationToken)
    {
        if (memberId == Guid.Empty || classId == Guid.Empty)
            throw new ArgumentException("Member and class identifiers are required.");

        return repository.CancelAsync(memberId, classId, cancellationToken);
    }
}

public sealed class BookingRuleException(string message) : InvalidOperationException(message);
