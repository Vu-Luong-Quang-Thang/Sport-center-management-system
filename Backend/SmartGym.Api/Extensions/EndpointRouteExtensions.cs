using SmartGym.Api.Endpoints.Auth;
using SmartGym.Api.Endpoints.Bookings;
using SmartGym.Api.Endpoints.Catalog;
using SmartGym.Api.Endpoints.Classes;
using SmartGym.Api.Endpoints.Memberships;
using SmartGym.Api.Endpoints.Payments;
using SmartGym.Api.Endpoints.Reception;
using SmartGym.Api.Endpoints.Reports;
using SmartGym.Api.Endpoints.System;
using SmartGym.Api.Endpoints.Users;

namespace SmartGym.Api.Extensions;

/// <summary>
/// Central endpoint registration map grouped by business flow.
/// Each module exposes one <c>Map*Endpoints()</c> extension method inside <c>Endpoints/&lt;Module&gt;/</c>
/// and adds a single registration line below.
/// </summary>
public static class EndpointRouteExtensions
{
    public static IEndpointRouteBuilder MapSmartGymEndpoints(this IEndpointRouteBuilder app)
    {
        // ── System & Diagnostics ──
        app.MapHealthEndpoints();

        // ── Flow 1: User & Membership Management (Person 1 & Person 2) ──
        app.MapAuthEndpoints();
        app.MapUserEndpoints();
        app.MapPackageEndpoints();
        app.MapSubscriptionEndpoints();
        app.MapFrontDeskRegistrationEndpoints();

        // ── Flow 2: Class Booking & Schedule Management (Person 3, Person 4 & Person 5) ──
        app.MapSportEndpoints();
        app.MapFacilityEndpoints();
        app.MapRoomAndOptionsEndpoints();
        app.MapCoachSportEndpoints();
        app.MapClassEndpoints();
        app.MapBookingEndpoints();

        // ── Flow 3: Payment & Reporting ──
        app.MapPaymentEndpoints();
        app.MapOnlinePaymentEndpoints();
        app.MapMemberRevenueReportEndpoints();
        app.MapClassReportEndpoints();
        app.MapBookingReportEndpoints();

        // ── Flow 4: Training & Attendance Management ──

        return app;
    }
}
