using SmartGym.Api.Endpoints;
using SmartGym.Application.Bookings;
using SmartGym.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddAuthorization();
builder.Services.AddScoped<BookingService>();
builder.Services.AddScoped<PersonalScheduleService>();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required.");
builder.Services.AddBookingInfrastructure(connectionString);

var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { status = "healthy" }));
app.MapBookingEndpoints();

app.Run();

public partial class Program;
