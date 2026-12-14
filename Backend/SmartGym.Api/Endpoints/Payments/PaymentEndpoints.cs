using System.Net;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using SmartGym.Api.Security;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Application.Common;
using SmartGym.Application.Payments;

namespace SmartGym.Api.Endpoints.Payments;

public static class PaymentEndpoints
{
    public static IEndpointRouteBuilder MapPaymentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/payments")
            .WithTags("Flow 3 - Payments")
            .RequireAuthorization();

        group.MapGet("/invoices", async (
            string? status,
            Guid? userId,
            DateTime? from,
            DateTime? to,
            int? page,
            int? pageSize,
            [FromServices] IPaymentService service,
            CancellationToken ct) =>
            Results.Ok(await service.ListAsync(
                new InvoiceListQuery(status, userId, from, to, page ?? 1, pageSize ?? 20), ct)))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager)
            .WithSummary("Danh sách hóa đơn có lọc trạng thái, hội viên, thời gian (Lễ tân / Quản lý)");

        group.MapGet("/pending-subscriptions", async (
            Guid? userId,
            [FromServices] IPaymentService service,
            CancellationToken ct) =>
            Results.Ok(await service.GetPendingSubscriptionsAsync(userId, ct)))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager)
            .WithSummary("Danh sách gói đăng ký đang chờ thanh toán để lễ tân lập hóa đơn và thu tiền");

        group.MapPost("/invoices", async (
            CreateInvoiceRequest request,
            [FromServices] IPaymentService service,
            CancellationToken ct) =>
        {
            var created = await service.CreateForSubscriptionAsync(request.SubscriptionId, ct);
            return Results.Created($"/api/payments/invoices/{created.Id}", created);
        })
        .WithSummary("Tạo hóa đơn cho subscription đang pending (Hội viên cho gói của mình, hoặc Lễ tân / Quản lý)");

        group.MapPost("/invoices/{id:guid}/collect", async (
            Guid id,
            CollectInvoiceRequest request,
            [FromServices] IPaymentService service,
            CancellationToken ct) =>
            Results.Ok(await service.CollectAsync(id, request.PaymentMethod, request.Note, ct)))
            .RequireAuthorization(AuthorizationPolicies.FrontDeskOrManager)
            .WithSummary("Xác nhận thu tiền mặt hoặc chuyển khoản tại quầy và kích hoạt subscription");

        group.MapPost("/invoices/{id:guid}/cancel", async (
            Guid id,
            CancelInvoiceRequest? request,
            [FromServices] IPaymentService service,
            CancellationToken ct) =>
            Results.Ok(await service.CancelAsync(id, request?.Reason, ct)))
            .WithSummary("Hủy hóa đơn đang chờ thanh toán");

        group.MapGet("/invoices/{id:guid}", async (Guid id, [FromServices] IPaymentService service, CancellationToken ct) =>
            await service.GetAsync(id, ct) is { } item ? Results.Ok(item) : Results.NotFound())
            .WithSummary("Xem chi tiết hóa đơn (Chủ hóa đơn hoặc Lễ tân / Quản lý)");

        group.MapGet("/invoices/me", async ([FromServices] ICurrentUserService current, [FromServices] IPaymentService service, CancellationToken ct) =>
            current.UserId is { } id ? Results.Ok(await service.GetForUserAsync(id, ct)) : Results.Unauthorized())
            .WithSummary("Lịch sử hóa đơn của tài khoản đang đăng nhập");

        group.MapGet("/invoices/{id:guid}/print", async (Guid id, [FromServices] IPaymentService service, CancellationToken ct) =>
        {
            var receipt = await service.GetReceiptAsync(id, ct);
            if (receipt is null)
                return Results.NotFound();

            var createdLocal = CenterTime.ToLocal(receipt.CreatedAtUtc).ToString("dd/MM/yyyy HH:mm");
            var paidLocal = receipt.PaidAtUtc is { } paidAt
                ? CenterTime.ToLocal(paidAt).ToString("dd/MM/yyyy HH:mm")
                : "Chưa thanh toán";
            var methodLabel = receipt.PaymentMethod switch
            {
                "cash" => "Tiền mặt",
                "bank_transfer" => "Chuyển khoản / VNPay",
                _ => "Chưa chọn"
            };
            var lineRows = string.Join("", (receipt.Items ?? []).Select(item =>
                $"<tr><td>{WebUtility.HtmlEncode(item.Description ?? "Gói tập")}</td><td>{item.Quantity}</td><td>{item.UnitPrice:N0} VND</td><td>{item.LineTotal:N0} VND</td></tr>"));
            var periodText = receipt.StartDate is not null && receipt.EndDate is not null
                ? $"{receipt.StartDate:dd/MM/yyyy} - {receipt.EndDate:dd/MM/yyyy}"
                : "Chưa xác định";

            var html = $$"""
                <!doctype html>
                <html lang="vi">
                <head>
                  <meta charset="utf-8" />
                  <title>Biên nhận {{WebUtility.HtmlEncode(receipt.InvoiceNumber)}}</title>
                  <style>
                    body { font-family: Arial, sans-serif; max-width: 680px; margin: 24px auto; color: #0f172a; line-height: 1.5; }
                    .card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; }
                    h1 { margin: 0 0 4px; font-size: 20px; color: #065f46; }
                    h2 { margin: 0 0 16px; font-size: 16px; color: #334155; }
                    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                    td { padding: 8px 4px; border-bottom: 1px solid #e2e8f0; }
                    td.label { font-weight: 600; width: 42%; color: #475569; }
                    .total { font-size: 18px; font-weight: 700; color: #047857; }
                    @media print { .no-print { display: none; } }
                  </style>
                </head>
                <body>
                  <div class="card">
                    <h1>SMARTGYM SPORTS CENTER</h1>
                    <h2>BIÊN NHẬN THANH TOÁN — {{WebUtility.HtmlEncode(receipt.InvoiceNumber)}}</h2>
                    <table>
                      <tr><td class="label">Hội viên</td><td>{{WebUtility.HtmlEncode(receipt.MemberName)}} ({{WebUtility.HtmlEncode(receipt.MemberCode ?? "N/A")}})</td></tr>
                      <tr><td class="label">Gói tập</td><td>{{WebUtility.HtmlEncode(receipt.PackageName ?? "Gói hội viên")}} ({{WebUtility.HtmlEncode(receipt.BillingPeriod ?? "-")}})</td></tr>
                      <tr><td class="label">Hiệu lực gói</td><td>{{WebUtility.HtmlEncode(periodText)}}</td></tr>
                      <tr><td colspan="2"><table><thead><tr><th>Khoản thu</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>{{lineRows}}</tbody></table></td></tr>
                      <tr><td class="label">Số tiền</td><td class="total">{{receipt.TotalAmount:N0}} VND</td></tr>
                      <tr><td class="label">Phương thức</td><td>{{WebUtility.HtmlEncode(methodLabel)}}</td></tr>
                      <tr><td class="label">Trạng thái</td><td>{{WebUtility.HtmlEncode(receipt.Status)}}</td></tr>
                      <tr><td class="label">Ngày lập (UTC+7)</td><td>{{createdLocal}}</td></tr>
                      <tr><td class="label">Thời điểm thanh toán (UTC+7)</td><td>{{paidLocal}}</td></tr>
                      <tr><td class="label">Nhân viên thu / Nguồn</td><td>{{WebUtility.HtmlEncode(receipt.CollectorName ?? "Thanh toán trực tuyến")}}</td></tr>
                      <tr><td class="label">Mã tham chiếu giao dịch</td><td>{{WebUtility.HtmlEncode(receipt.GatewayTransactionReference ?? "-")}}</td></tr>
                      <tr><td class="label">Ghi chú</td><td>{{WebUtility.HtmlEncode(receipt.Note ?? "-")}}</td></tr>
                    </table>
                    <p class="no-print" style="margin-top:16px;"><button onclick="window.print()">In biên nhận</button></p>
                  </div>
                </body>
                </html>
                """;

            return Results.Content(html, "text/html", Encoding.UTF8);
        })
        .WithSummary("In biên nhận HTML đầy đủ thông tin hội viên và gói tập (giờ UTC+7)");

        return app;
    }
}
