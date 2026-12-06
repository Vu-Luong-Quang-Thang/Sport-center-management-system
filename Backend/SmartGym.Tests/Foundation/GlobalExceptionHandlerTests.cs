using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using SmartGym.Api.Common;

namespace SmartGym.Tests.Foundation;

public sealed class GlobalExceptionHandlerTests
{
    [Theory]
    [InlineData(PostgresErrorCodes.UniqueViolation, StatusCodes.Status409Conflict, "Conflict")]
    [InlineData(PostgresErrorCodes.ForeignKeyViolation, StatusCodes.Status400BadRequest, "Invalid request")]
    [InlineData(PostgresErrorCodes.NotNullViolation, StatusCodes.Status400BadRequest, "Invalid request")]
    [InlineData(PostgresErrorCodes.CheckViolation, StatusCodes.Status400BadRequest, "Invalid request")]
    public async Task TryHandleAsync_MapsPostgresConstraintViolationsToExpectedHttpStatus(
        string sqlState,
        int expectedStatus,
        string expectedTitle)
    {
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance);
        var context = new DefaultHttpContext();
        context.Request.Path = "/api/test";
        context.Response.Body = new MemoryStream();

        var pgException = new PostgresException("constraint violation", "ERROR", "ERROR", sqlState);
        var dbException = new DbUpdateException("Save failed", pgException);

        var handled = await handler.TryHandleAsync(context, dbException, CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(expectedStatus, context.Response.StatusCode);

        context.Response.Body.Position = 0;
        using var payload = await JsonDocument.ParseAsync(context.Response.Body);
        Assert.Equal(expectedStatus, payload.RootElement.GetProperty("status").GetInt32());
        Assert.Equal(expectedTitle, payload.RootElement.GetProperty("title").GetString());
        Assert.False(string.IsNullOrWhiteSpace(payload.RootElement.GetProperty("message").GetString()));
    }

    [Fact]
    public async Task TryHandleAsync_NonConstraintDbUpdateException_Returns500WithoutLeakingInternalMessage()
    {
        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance);
        var context = new DefaultHttpContext();
        context.Request.Path = "/api/test";
        context.Response.Body = new MemoryStream();

        var dbException = new DbUpdateException("sensitive internal sql error", new InvalidOperationException("secret"));

        var handled = await handler.TryHandleAsync(context, dbException, CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);

        context.Response.Body.Position = 0;
        using var payload = await JsonDocument.ParseAsync(context.Response.Body);
        var detail = payload.RootElement.GetProperty("detail").GetString();
        Assert.DoesNotContain("sensitive internal sql error", detail ?? string.Empty);
    }
}
