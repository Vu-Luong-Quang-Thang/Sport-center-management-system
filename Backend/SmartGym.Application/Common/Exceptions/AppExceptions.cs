namespace SmartGym.Application.Common.Exceptions;

public sealed class NotFoundException(string message) : Exception(message);

public sealed class ConflictException(string message, IReadOnlyList<object>? conflicts = null) : Exception(message)
{
    public IReadOnlyList<object>? Conflicts { get; } = conflicts;
}

public sealed class ValidationException(string message) : Exception(message);

public sealed class ForbiddenException(string message) : Exception(message);

public sealed class UnauthorizedAppException(string message) : Exception(message);
