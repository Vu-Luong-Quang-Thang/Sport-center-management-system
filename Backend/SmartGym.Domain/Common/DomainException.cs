namespace SmartGym.Domain.Common;

/// <summary>
/// Represents a business rule violation inside the Domain layer (maps to HTTP 400 Bad Request).
/// </summary>
public class DomainException(string message) : Exception(message);
