using System.Security.Claims;
using SmartGym.Application.Bookings;

namespace SmartGym.Api.Endpoints;

public static class BookingEndpoints
{
    public static IEndpointRouteBuilder MapBookingEndpoints(this IEndpointRouteBuilder app)
    {
        var classes = app.MapGroup("/api/classes").WithTags("Class Booking");

        classes.MapPost("/{classId:guid}/book", async (
            Guid classId,
            BookClassRequest request,
            ClaimsPrincipal user,
            BookingService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var memberId))
                return Results.Unauthorized();

            return await ExecuteAsync(
                () => service.BookAsync(memberId, classId, request.SubscriptionId, cancellationToken));
        }).RequireAuthorization(policy => policy.RequireRole("member"));

        classes.MapPost("/{classId:guid}/cancel-booking", async (
            Guid classId,
            ClaimsPrincipal user,
            BookingService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var memberId))
                return Results.Unauthorized();

            return await ExecuteAsync(() => service.CancelAsync(memberId, classId, cancellationToken));
        }).RequireAuthorization(policy => policy.RequireRole("member"));

        classes.MapPost("/{classId:guid}/book-for-member", async (
            Guid classId,
            BookClassForMemberRequest request,
            BookingService service,
            CancellationToken cancellationToken) =>
            await ExecuteAsync(
                () => service.BookAsync(request.MemberId, classId, request.SubscriptionId, cancellationToken)))
        .RequireAuthorization(policy => policy.RequireRole("receptionist", "center_manager"));

        classes.MapPost("/{classId:guid}/cancel-for-member", async (
            Guid classId,
            CancelClassForMemberRequest request,
            BookingService service,
            CancellationToken cancellationToken) =>
            await ExecuteAsync(() => service.CancelAsync(request.MemberId, classId, cancellationToken)))
        .RequireAuthorization(policy => policy.RequireRole("receptionist", "center_manager"));

        var schedules = app.MapGroup("/api/schedule").WithTags("Personal Schedule");

        schedules.MapGet("/member", async (
            ClaimsPrincipal user,
            PersonalScheduleService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var memberId))
                return Results.Unauthorized();
            return Results.Ok(await service.GetMemberAsync(memberId, cancellationToken));
        }).RequireAuthorization(policy => policy.RequireRole("member"));

        schedules.MapGet("/coach", async (
            ClaimsPrincipal user,
            PersonalScheduleService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetCoachId(user, out var coachId))
                return Results.Unauthorized();
            return Results.Ok(await service.GetCoachAsync(coachId, cancellationToken));
        }).RequireAuthorization(policy => policy.RequireRole("coach"));

        schedules.MapGet("/manager", async (
            PersonalScheduleService service,
            CancellationToken cancellationToken) =>
            Results.Ok(await service.GetManagerAsync(cancellationToken)))
        .RequireAuthorization(policy => policy.RequireRole("center_manager"));

        return app;
    }

    private static async Task<IResult> ExecuteAsync(Func<Task<BookingResult>> action)
    {
        try
        {
            var result = await action();
            return result.Outcome switch
            {
                BookingOutcome.ClassNotFound or BookingOutcome.BookingNotFound => Results.NotFound(result),
                BookingOutcome.ClassUnavailable => Results.Conflict(result),
                BookingOutcome.AlreadyBooked or BookingOutcome.AlreadyWaitlisted => Results.Ok(result),
                _ => Results.Ok(result)
            };
        }
        catch (BookingRuleException exception)
        {
            return Results.Conflict(new { message = exception.Message });
        }
    }

    private static bool TryGetUserId(ClaimsPrincipal user, out Guid userId) =>
        Guid.TryParse(
            user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub"),
            out userId);

    private static bool TryGetCoachId(ClaimsPrincipal user, out Guid coachId) =>
        Guid.TryParse(user.FindFirstValue("coach_id"), out coachId);
}
