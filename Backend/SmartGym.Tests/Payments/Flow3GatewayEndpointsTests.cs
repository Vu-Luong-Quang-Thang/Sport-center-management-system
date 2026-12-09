using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartGym.Api.Common;
using SmartGym.Api.Endpoints.Payments;
using SmartGym.Api.Extensions;
using SmartGym.Api.Security;
using SmartGym.Application;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Payments;

public sealed class Flow3GatewayEndpointsTests
{
    private const string TestJwtSecret = "Flow3GatewayTestOnly_JwtSigningKey_AtLeast32Bytes!";
    private const string TestTmnCode = "DEMO1234";
    private const string TestHashSecret = "VNPAY_SANDBOX_TEST_SECRET_KEY_2026";

    [Theory]
    [InlineData(null, HttpStatusCode.Unauthorized)]
    [InlineData(RoleNames.Member, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Coach, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.Receptionist, HttpStatusCode.Forbidden)]
    [InlineData(RoleNames.CenterManager, HttpStatusCode.OK)]
    public async Task AuditLogsEndpoint_enforces_CenterManagerOnly_rbac(string? role, HttpStatusCode expectedStatus)
    {
        await using var app = await CreateTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        if (role is not null)
        {
            var token = CreateToken(app, Guid.NewGuid(), role);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        var response = await client.GetAsync("/api/audit-logs");
        Assert.Equal(expectedStatus, response.StatusCode);
    }

    [Fact]
    public async Task VnPay_end_to_end_create_url_callback_and_ipn_pipeline_works()
    {
        await using var app = await CreateTestAppAsync();
        using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

        Guid memberId;
        Guid subscriptionId;
        Guid invoiceId;

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
            var role = new Role { Id = Guid.NewGuid(), Name = RoleNames.Member };
            var member = new User
            {
                Id = Guid.NewGuid(),
                RoleId = role.Id,
                FullName = "Phạm Hội Viên",
                Email = "member@smartgym.local",
                MemberCode = "MEM-VNP",
                Status = true
            };
            var package = new Package { Id = "pkg-vnp", Name = "Standard", MonthlyPrice = 890_000m, YearlyPrice = 8_900_000m };
            var sub = new Subscription
            {
                Id = Guid.NewGuid(),
                UserId = member.Id,
                PackageId = package.Id,
                BillingPeriod = "monthly",
                DurationMonths = 1,
                TotalAmount = 890_000m,
                PaymentMethod = PaymentMethods.BankTransfer,
                PaymentStatus = SubscriptionPaymentStatuses.Pending,
                StartDate = DateTime.UtcNow.Date,
                EndDate = DateTime.UtcNow.Date.AddMonths(1),
                CreatedAt = DateTime.UtcNow
            };
            var invoice = new Invoice(Guid.NewGuid(), member.Id, sub.Id, sub.TotalAmount, DateTime.UtcNow, createdBy: member.Id);

            db.Roles.Add(role);
            db.Users.Add(member);
            db.Packages.Add(package);
            db.Subscriptions.Add(sub);
            db.Invoices.Add(invoice);
            await db.SaveChangesAsync();

            memberId = member.Id;
            subscriptionId = sub.Id;
            invoiceId = invoice.Id;
        }

        // Anonymous request to create VNPay URL must be 401
        var anonResponse = await client.PostAsync($"/api/payments/online/vnpay/{invoiceId}", null);
        Assert.Equal(HttpStatusCode.Unauthorized, anonResponse.StatusCode);

        // Member owner creates VNPay URL
        var memberToken = CreateToken(app, memberId, RoleNames.Member);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", memberToken);
        var createUrlResponse = await client.PostAsync($"/api/payments/online/vnpay/{invoiceId}", null);
        Assert.Equal(HttpStatusCode.OK, createUrlResponse.StatusCode);

        using var urlJson = JsonDocument.Parse(await createUrlResponse.Content.ReadAsStringAsync());
        var paymentUrl = urlJson.RootElement.GetProperty("url").GetString();
        Assert.NotNull(paymentUrl);
        Assert.Contains("vnp_Amount=89000000", paymentUrl, StringComparison.Ordinal);

        // Invalid signature on anonymous IPN returns exact PascalCase RspCode 97 / Message
        client.DefaultRequestHeaders.Authorization = null;
        var invalidIpn = await client.GetAsync("/api/payments/online/vnpay/ipn?vnp_Amount=89000000&vnp_SecureHash=deadbeef");
        Assert.Equal(HttpStatusCode.OK, invalidIpn.StatusCode);
        using var invalidIpnJson = JsonDocument.Parse(await invalidIpn.Content.ReadAsStringAsync());
        Assert.Equal("97", invalidIpnJson.RootElement.GetProperty("RspCode").GetString());
        Assert.False(string.IsNullOrWhiteSpace(invalidIpnJson.RootElement.GetProperty("Message").GetString()));

        // Signed callback with wrong amount returns exact PascalCase RspCode 04 / Message on IPN
        var wrongAmountQuery = BuildSignedVnPayQuery(invoiceId, amountVnd: 100_000m, txnNo: "VNP-WRONG-AMT");
        var wrongAmountIpn = await client.GetAsync($"/api/payments/online/vnpay/ipn?{wrongAmountQuery}");
        Assert.Equal(HttpStatusCode.OK, wrongAmountIpn.StatusCode);
        using var wrongAmountJson = JsonDocument.Parse(await wrongAmountIpn.Content.ReadAsStringAsync());
        Assert.Equal("04", wrongAmountJson.RootElement.GetProperty("RspCode").GetString());
        Assert.Equal("Invalid amount", wrongAmountJson.RootElement.GetProperty("Message").GetString());

        // Valid signed callback confirms invoice and activates subscription
        var validQuery = BuildSignedVnPayQuery(invoiceId, amountVnd: 890_000m, txnNo: "VNP-OK-20261208");
        var callbackResponse = await client.GetAsync($"/api/payments/online/vnpay/callback?{validQuery}");
        Assert.Equal(HttpStatusCode.OK, callbackResponse.StatusCode);

        // Idempotent IPN call on the already-confirmed transaction returns exact PascalCase RspCode 00 / Message
        var confirmIpn = await client.GetAsync($"/api/payments/online/vnpay/ipn?{validQuery}");
        Assert.Equal(HttpStatusCode.OK, confirmIpn.StatusCode);
        using var confirmIpnJson = JsonDocument.Parse(await confirmIpn.Content.ReadAsStringAsync());
        Assert.Equal("00", confirmIpnJson.RootElement.GetProperty("RspCode").GetString());
        Assert.Equal("Confirm Success", confirmIpnJson.RootElement.GetProperty("Message").GetString());

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
            var sub = await db.Subscriptions.SingleAsync(x => x.Id == subscriptionId);
            var inv = await db.Invoices.SingleAsync(x => x.Id == invoiceId);
            Assert.Equal(SubscriptionPaymentStatuses.Completed, sub.PaymentStatus);
            Assert.Equal(InvoiceStatuses.Completed, inv.Status);
            Assert.Equal("VNP-OK-20261208", inv.GatewayTransactionReference);
        }

        // Creating VNPay URL for an already-completed invoice must be 409 Conflict
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", memberToken);
        var duplicateCreate = await client.PostAsync($"/api/payments/online/vnpay/{invoiceId}", null);
        Assert.Equal(HttpStatusCode.Conflict, duplicateCreate.StatusCode);
    }

    private static string BuildSignedVnPayQuery(Guid invoiceId, decimal amountVnd, string txnNo)
    {
        var fields = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["vnp_TmnCode"] = TestTmnCode,
            ["vnp_Amount"] = decimal.Round(amountVnd * 100m, 0).ToString("0"),
            ["vnp_TxnRef"] = invoiceId.ToString("N"),
            ["vnp_ResponseCode"] = "00",
            ["vnp_TransactionStatus"] = "00",
            ["vnp_TransactionNo"] = txnNo,
            ["vnp_PayDate"] = "20261208123000"
        };

        var canonical = string.Join("&", fields.Select(x => $"{WebUtility.UrlEncode(x.Key)}={WebUtility.UrlEncode(x.Value)}"));
        using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(TestHashSecret));
        var hash = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant();
        return $"{canonical}&vnp_SecureHash={hash}";
    }

    private static string CreateToken(WebApplication app, Guid userId, string role)
    {
        var tokenService = app.Services.GetRequiredService<ITokenService>();
        return tokenService.GenerateJwtToken(
            new User
            {
                Id = userId,
                FullName = $"Test {role}",
                Email = $"{role}@smartgym.local",
                Status = true
            },
            role);
    }

    private static async Task<WebApplication> CreateTestAppAsync()
    {
        var dbName = $"flow3-gateway-http-{Guid.NewGuid()}";
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Logging.ClearProviders();

        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "SmartGym.Api",
            ["Jwt:Audience"] = "SmartGym.Client",
            ["Jwt:Secret"] = TestJwtSecret,
            ["Jwt:ExpiresInMinutes"] = "60",
            ["VnPay:TmnCode"] = TestTmnCode,
            ["VnPay:HashSecret"] = TestHashSecret,
            ["VnPay:BaseUrl"] = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
            ["VnPay:ReturnUrl"] = "http://localhost:5000/api/payments/online/vnpay/callback"
        });

        builder.Services.AddProblemDetails();
        builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
        builder.Services.AddSmartGymAuthentication(builder.Configuration);
        builder.Services.AddSmartGymAuthorization();

        builder.Services.AddDbContext<SmartGymDbContext>(options => options.UseInMemoryDatabase(dbName));
        builder.Services.AddSingleton<ITokenService>(
            new TokenService(Options.Create(new JwtOptions
            {
                Issuer = "SmartGym.Api",
                Audience = "SmartGym.Client",
                Secret = TestJwtSecret,
                ExpiresInMinutes = 60
            })));
        builder.Services.AddPaymentApplication();
        builder.Services.AddPaymentInfrastructure();
        builder.Services.AddFlow3Gateway(builder.Configuration);

        var app = builder.Build();
        app.UseExceptionHandler();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapPaymentEndpoints();
        app.MapOnlinePaymentEndpoints();

        await app.StartAsync();
        return app;
    }
}

