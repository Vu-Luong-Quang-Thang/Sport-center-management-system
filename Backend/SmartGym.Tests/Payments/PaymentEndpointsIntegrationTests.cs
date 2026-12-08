using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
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
using SmartGym.Application.Common.Models;
using SmartGym.Application.Payments;
using SmartGym.Domain.Constants;
using SmartGym.Domain.Entities;
using SmartGym.Infrastructure;
using SmartGym.Infrastructure.Authentication;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Tests.Payments;

public sealed class PaymentEndpointsIntegrationTests
{
    private const string TestJwtKey = "PaymentHttpIntegrationOnly_Key_AtLeast32Bytes!";

    [Fact]
    public async Task Member_invoice_creation_and_front_desk_collection_complete_over_http()
    {
        await using var app = await CreateTestApplicationAsync();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SmartGymDbContext>();
        var memberId = Guid.NewGuid();
        var receptionistId = Guid.NewGuid();
        var memberRole = new Role { Id = Guid.NewGuid(), Name = RoleNames.Member };
        var memberUser = new User
        {
            Id = memberId,
            RoleId = memberRole.Id,
            Role = memberRole,
            FullName = "Test member",
            Email = $"{memberId:N}@test.local",
            MemberCode = "MB-HTTP-TEST"
        };
        var package = new Package
        {
            Id = $"pkg-{Guid.NewGuid():N}"[..16],
            Name = "Test membership",
            MonthlyPrice = 125_000m,
            YearlyPrice = 1_250_000m
        };
        var subscription = new Subscription
        {
            Id = Guid.NewGuid(),
            UserId = memberId,
            User = memberUser,
            PackageId = package.Id,
            Package = package,
            BillingPeriod = "monthly",
            DurationMonths = 1,
            TotalAmount = 125_000m,
            PaymentMethod = PaymentMethods.Cash,
            PaymentStatus = SubscriptionPaymentStatuses.Pending,
            StartDate = DateTime.UtcNow.Date,
            EndDate = DateTime.UtcNow.Date.AddMonths(1),
            CreatedAt = DateTime.UtcNow
        };
        db.Roles.Add(memberRole);
        db.Users.Add(memberUser);
        db.Packages.Add(package);
        db.Subscriptions.Add(subscription);
        await db.SaveChangesAsync();

        using var member = CreateAuthenticatedClient(app, memberId, RoleNames.Member);
        using var receptionist = CreateAuthenticatedClient(app, receptionistId, RoleNames.Receptionist);

        var pendingBeforeInvoice = await receptionist.GetFromJsonAsync<PendingSubscriptionItem[]>("/api/payments/pending-subscriptions");
        Assert.NotNull(pendingBeforeInvoice);
        Assert.Contains(pendingBeforeInvoice, item => item.SubscriptionId == subscription.Id);

        var createdResponse = await member.PostAsJsonAsync(
            "/api/payments/invoices",
            new { subscriptionId = subscription.Id });
        var createdBody = await createdResponse.Content.ReadAsStringAsync();
        Assert.True(createdResponse.StatusCode == HttpStatusCode.Created, $"Unexpected invoice creation response ({(int)createdResponse.StatusCode}): {createdBody}");
        var invoice = await createdResponse.Content.ReadFromJsonAsync<InvoiceItem>();
        Assert.NotNull(invoice);
        Assert.Equal(subscription.Id, invoice.SubscriptionId);
        Assert.Equal(125_000m, invoice.TotalAmount);
        Assert.Equal(InvoiceStatuses.Pending, invoice.Status);

        var memberHistoryResponse = await member.GetAsync("/api/payments/invoices/me");
        var memberHistoryBody = await memberHistoryResponse.Content.ReadAsStringAsync();
        Assert.True(memberHistoryResponse.IsSuccessStatusCode, $"Unexpected invoice history response ({(int)memberHistoryResponse.StatusCode}): {memberHistoryBody}");
        var memberHistory = System.Text.Json.JsonSerializer.Deserialize<InvoiceItem[]>(memberHistoryBody, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web));
        Assert.NotNull(memberHistory);
        Assert.Contains(memberHistory, item => item.Id == invoice.Id);

        var pendingResponse = await receptionist.GetAsync("/api/payments/pending-subscriptions");
        Assert.Equal(HttpStatusCode.OK, pendingResponse.StatusCode);
        var pending = await pendingResponse.Content.ReadFromJsonAsync<PendingSubscriptionItem[]>();
        Assert.NotNull(pending);
        Assert.Contains(pending, item => item.SubscriptionId == subscription.Id && item.ExistingInvoiceId == invoice.Id);

        var staffInvoices = await receptionist.GetFromJsonAsync<PagedResult<InvoiceItem>>("/api/payments/invoices?page=1&pageSize=20");
        Assert.NotNull(staffInvoices);
        Assert.Contains(staffInvoices.Items, item => item.Id == invoice.Id);

        var forbiddenList = await member.GetAsync("/api/payments/invoices");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenList.StatusCode);

        var collectResponse = await receptionist.PostAsJsonAsync(
            $"/api/payments/invoices/{invoice.Id}/collect",
            new { paymentMethod = "bank_transfer", note = "HTTP contract test" });
        Assert.Equal(HttpStatusCode.OK, collectResponse.StatusCode);
        var collected = await collectResponse.Content.ReadFromJsonAsync<InvoiceItem>();
        Assert.NotNull(collected);
        Assert.Equal(InvoiceStatuses.Completed, collected.Status);
        Assert.Equal(PaymentMethods.BankTransfer, collected.PaymentMethod);

        var receiptResponse = await member.GetAsync($"/api/payments/invoices/{invoice.Id}/print");
        Assert.Equal(HttpStatusCode.OK, receiptResponse.StatusCode);
        Assert.Contains("BIÊN NHẬN THANH TOÁN", await receiptResponse.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        await db.Entry(subscription).ReloadAsync();
        var updatedSubscription = subscription;
        Assert.Equal(SubscriptionPaymentStatuses.Completed, updatedSubscription.PaymentStatus);
        Assert.NotNull(updatedSubscription.PaidAt);
        Assert.Contains(await db.AuditLogs.ToListAsync(), audit => audit.Action == "invoice.collected");
    }

    private static HttpClient CreateAuthenticatedClient(WebApplication app, Guid userId, string role)
    {
        var tokenService = app.Services.GetRequiredService<ITokenService>();
        var token = tokenService.GenerateJwtToken(
            new User { Id = userId, FullName = $"Test {role}", Email = $"{userId:N}@test.local" },
            role);
        var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<WebApplication> CreateTestApplicationAsync()
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Logging.ClearProviders();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "SmartGym.Api",
            ["Jwt:Audience"] = "SmartGym.Client",
            ["Jwt:Secret"] = TestJwtKey,
            ["Jwt:ExpiresInMinutes"] = "60"
        });

        builder.Services.AddProblemDetails();
        builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
        builder.Services.AddSmartGymAuthentication(builder.Configuration);
        builder.Services.AddSmartGymAuthorization();
        builder.Services.AddApplication();
        builder.Services.AddPaymentInfrastructure();
        builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
        builder.Services.AddSingleton<ITokenService>(new TokenService(Options.Create(new JwtOptions
        {
            Issuer = "SmartGym.Api",
            Audience = "SmartGym.Client",
            Secret = TestJwtKey,
            ExpiresInMinutes = 60
        })));
        var databaseName = $"payment-http-tests-{Guid.NewGuid()}";
        var databaseRoot = new InMemoryDatabaseRoot();
        builder.Services.AddDbContext<SmartGymDbContext>(options =>
            options.UseInMemoryDatabase(databaseName, databaseRoot));

        var app = builder.Build();
        app.UseExceptionHandler();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapPaymentEndpoints();
        await app.StartAsync();
        return app;
    }
}
