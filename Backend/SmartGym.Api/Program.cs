using SmartGym.Api.Common;
using SmartGym.Api.BackgroundServices;
using SmartGym.Api.Extensions;
using SmartGym.Api.Security;
using SmartGym.Application;
using SmartGym.Application.Abstractions.Authentication;
using SmartGym.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// ── Error Handling & Request Context ──
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();

// ── Cross-Cutting API Policies (CORS, Auth, Swagger) ──
builder.Services.AddSmartGymCors(builder.Configuration);
builder.Services.AddSmartGymAuthentication(builder.Configuration);
builder.Services.AddSmartGymAuthorization();
builder.Services.AddSmartGymSwagger();

// ── Clean Architecture Layers ──
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHostedService<SubscriptionExpiryWorker>();

var app = builder.Build();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors(CorsExtensions.FrontendPolicyName);
app.UseAuthentication();
app.UseAuthorization();

app.MapSmartGymEndpoints();

app.Run();

public partial class Program;
