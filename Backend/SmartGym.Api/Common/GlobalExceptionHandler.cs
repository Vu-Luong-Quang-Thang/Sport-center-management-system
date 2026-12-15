using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SmartGym.Application.Common.Exceptions;
using SmartGym.Domain.Common;

namespace SmartGym.Api.Common;

/// <summary>
/// Centralized exception-to-ProblemDetails translator across all Minimal API endpoints.
/// </summary>
public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (statusCode, title, detail) = MapException(exception);

        if (statusCode >= 500)
        {
            logger.LogError(exception, "Unhandled exception while processing {Method} {Path}",
                httpContext.Request.Method, httpContext.Request.Path);
        }
        else if (exception is DbUpdateException)
        {
            logger.LogWarning(exception, "Database constraint violation while processing {Method} {Path}",
                httpContext.Request.Method, httpContext.Request.Path);
        }

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problemDetails.Extensions["message"] = detail;
        if (exception is ConflictException { Conflicts: { Count: > 0 } conflicts })
        {
            problemDetails.Extensions["conflicts"] = conflicts;
        }

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(problemDetails, cancellationToken);
        return true;
    }

    private static (int StatusCode, string Title, string Detail) MapException(Exception exception) =>
        exception switch
        {
            DomainException or ValidationException or ArgumentException =>
                (StatusCodes.Status400BadRequest, "Invalid request", exception.Message),
            BadHttpRequestException =>
                (StatusCodes.Status400BadRequest, "Invalid request", "Dữ liệu yêu cầu không đúng định dạng JSON hoặc thiếu nội dung."),
            UnauthorizedAppException =>
                (StatusCodes.Status401Unauthorized, "Unauthorized", exception.Message),
            ForbiddenException =>
                (StatusCodes.Status403Forbidden, "Forbidden", exception.Message),
            NotFoundException =>
                (StatusCodes.Status404NotFound, "Resource not found", exception.Message),
            ConflictException =>
                (StatusCodes.Status409Conflict, "Conflict", exception.Message),
            GoogleSignInNotConfiguredException =>
                (StatusCodes.Status503ServiceUnavailable, "Google sign-in unavailable", exception.Message),
            DbUpdateException dbUpdateException => MapDatabaseException(dbUpdateException),
            _ => (StatusCodes.Status500InternalServerError,
                "Unexpected server error",
                "An unexpected error occurred. Please try again later.")
        };

    private static (int StatusCode, string Title, string Detail) MapDatabaseException(DbUpdateException exception)
    {
        var postgresException = FindPostgresException(exception);
        if (postgresException is null)
        {
            return (StatusCodes.Status500InternalServerError,
                "Unexpected server error",
                "An unexpected error occurred. Please try again later.");
        }

        return postgresException.SqlState switch
        {
            PostgresErrorCodes.UniqueViolation => (
                StatusCodes.Status409Conflict,
                "Conflict",
                "Dữ liệu đã tồn tại hoặc bị trùng lặp."),
            PostgresErrorCodes.ForeignKeyViolation => (
                StatusCodes.Status400BadRequest,
                "Invalid request",
                "Dữ liệu tham chiếu không tồn tại hoặc không hợp lệ."),
            PostgresErrorCodes.NotNullViolation or PostgresErrorCodes.CheckViolation => (
                StatusCodes.Status400BadRequest,
                "Invalid request",
                "Dữ liệu gửi lên không đáp ứng ràng buộc hợp lệ của hệ thống."),
            PostgresErrorCodes.StringDataRightTruncation => (
                StatusCodes.Status400BadRequest,
                "Invalid request",
                "Một hoặc nhiều trường thông tin vượt quá độ dài tối đa cho phép."),
            _ => (StatusCodes.Status500InternalServerError,
                "Unexpected server error",
                "An unexpected error occurred. Please try again later.")
        };
    }

    private static PostgresException? FindPostgresException(Exception? exception)
    {
        while (exception is not null)
        {
            if (exception is PostgresException postgresException)
            {
                return postgresException;
            }

            exception = exception.InnerException;
        }

        return null;
    }
}
