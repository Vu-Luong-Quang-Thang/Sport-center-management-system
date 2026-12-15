using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using SmartGym.Api.Security;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Infrastructure.Payments;

namespace SmartGym.Api.Endpoints.Payments;

public static class OnlinePaymentEndpoints
{
    public static IEndpointRouteBuilder MapOnlinePaymentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/payments/online/vnpay").WithTags("Flow 3 - VNPay");

        group.MapPost("/{invoiceId:guid}", async (
            Guid invoiceId,
            HttpContext context,
            [FromServices] IPaymentService payments,
            [FromServices] IOnlinePaymentGateway gateway,
            CancellationToken ct) =>
        {
            var invoice = await payments.GetAsync(invoiceId, ct);
            if (invoice is null)
                return Results.NotFound();

            if (!string.Equals(invoice.Status, InvoiceStatuses.Pending, StringComparison.OrdinalIgnoreCase))
                throw new ConflictException("Chỉ hóa đơn đang chờ thanh toán mới có thể tạo liên kết VNPay.");

            var ip = context.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            return Results.Ok(await gateway.CreatePaymentUrlAsync(invoice, ip, ct));
        })
        .RequireAuthorization()
        .WithSummary("Tạo URL thanh toán VNPay cho hóa đơn đang pending (Chủ hóa đơn hoặc Lễ tân / Quản lý)");

        group.MapGet("/callback", async (
            HttpRequest request,
            [FromServices] IPaymentService payments,
            [FromServices] IOnlinePaymentGateway gateway,
            [FromServices] IOptions<VnPayOptions> options,
            CancellationToken ct) =>
        {
            var query = request.Query.ToDictionary(x => x.Key, x => x.Value.ToString(), StringComparer.Ordinal);
            var result = gateway.ValidateCallback(query);
            var frontendUrl = options.Value.FrontendReturnUrl?.Trim();

            if (!result.IsValid || result.InvoiceId is null || result.TransactionReference is null)
            {
                if (!string.IsNullOrWhiteSpace(frontendUrl))
                {
                    var sep = frontendUrl.Contains('?') ? "&" : "?";
                    return Results.Redirect($"{frontendUrl}{sep}status=failed&code={Uri.EscapeDataString(result.ResponseCode ?? "99")}");
                }

                return Results.BadRequest(new { result.Error, result.ResponseCode });
            }

            InvoiceItem confirmed;
            try
            {
                confirmed = await payments.ConfirmOnlineAsync(
                    result.InvoiceId.Value,
                    result.Amount,
                    PaymentMethods.BankTransfer,
                    result.TransactionReference,
                    result.PaidAtUtc ?? DateTime.UtcNow,
                    ct);
            }
            catch (Exception ex) when (!string.IsNullOrWhiteSpace(frontendUrl) && ex is NotFoundException or ConflictException or ValidationException)
            {
                var sep = frontendUrl.Contains('?') ? "&" : "?";
                return Results.Redirect($"{frontendUrl}{sep}status=failed&invoiceId={result.InvoiceId.Value}&code=confirm_failed");
            }

            if (!string.IsNullOrWhiteSpace(frontendUrl))
            {
                var sep = frontendUrl.Contains('?') ? "&" : "?";
                return Results.Redirect($"{frontendUrl}{sep}status=completed&invoiceId={confirmed.Id}");
            }

            return Results.Ok(new { confirmed.Id, confirmed.Status, confirmed.GatewayTransactionReference });
        })
        .AllowAnonymous()
        .WithSummary("VNPay ReturnUrl callback đã xác minh chữ ký HMAC-SHA512");

        group.MapGet("/ipn", async (
            HttpRequest request,
            [FromServices] IPaymentService payments,
            [FromServices] IOnlinePaymentGateway gateway,
            CancellationToken ct) =>
        {
            var query = request.Query.ToDictionary(x => x.Key, x => x.Value.ToString(), StringComparer.Ordinal);
            var result = gateway.ValidateCallback(query);

            if (!result.IsValid)
            {
                var rspCode = result.Error?.Contains("signature", StringComparison.OrdinalIgnoreCase) == true ? "97" : "99";
                return Results.Ok(new VnPayIpnResponse(rspCode, result.Error ?? "Invalid request"));
            }

            if (result.InvoiceId is null || result.TransactionReference is null)
                return Results.Ok(new VnPayIpnResponse("01", "Order not found"));

            try
            {
                await payments.ConfirmOnlineAsync(
                    result.InvoiceId.Value,
                    result.Amount,
                    PaymentMethods.BankTransfer,
                    result.TransactionReference,
                    result.PaidAtUtc ?? DateTime.UtcNow,
                    ct);
                return Results.Ok(new VnPayIpnResponse("00", "Confirm Success"));
            }
            catch (NotFoundException)
            {
                return Results.Ok(new VnPayIpnResponse("01", "Order not found"));
            }
            catch (ConflictException ex) when (ex.Message.Contains("không khớp", StringComparison.OrdinalIgnoreCase))
            {
                return Results.Ok(new VnPayIpnResponse("04", "Invalid amount"));
            }
            catch (ConflictException ex) when (
                ex.Message.Contains("đã được xác nhận", StringComparison.OrdinalIgnoreCase)
                || ex.Message.Contains("already confirmed", StringComparison.OrdinalIgnoreCase))
            {
                return Results.Ok(new VnPayIpnResponse("02", "Order already confirmed"));
            }
            catch (ConflictException ex)
            {
                return Results.Ok(new VnPayIpnResponse("99", ex.Message));
            }
        })
        .AllowAnonymous()
        .WithSummary("VNPay Server-to-Server IPN webhook theo chuẩn RspCode/Message");

        app.MapGet("/api/audit-logs", async (
            string? entityType,
            string? action,
            Guid? actorId,
            DateTime? from,
            DateTime? to,
            int? page,
            int? pageSize,
            [FromServices] IAuditLogReader reader,
            CancellationToken ct) =>
            Results.Ok(await reader.ListAsync(
                new AuditLogQuery(entityType, action, actorId, from, to, page ?? 1, pageSize ?? 20), ct)))
            .WithTags("Flow 3 - Audit & Security")
            .RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)
            .WithSummary("Xem nhật ký hệ thống (audit_logs) dành riêng cho Center Manager");

        return app;
    }

    private sealed record VnPayIpnResponse(
        [property: JsonPropertyName("RspCode")] string RspCode,
        [property: JsonPropertyName("Message")] string Message);
}
