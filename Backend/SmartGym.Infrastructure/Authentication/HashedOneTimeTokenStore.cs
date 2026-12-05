using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using SmartGym.Application.Abstractions.Authentication;

namespace SmartGym.Infrastructure.Authentication;

/// <summary>
/// Thread-safe one-time OTP store that persists only salted SHA-256 digests (never plaintext OTPs),
/// enforces expiration, invalidates prior tokens on re-issue, and locks out after repeated failed guesses.
/// </summary>
public sealed class HashedOneTimeTokenStore(TimeProvider? timeProvider = null) : IOneTimeTokenStore
{
    public const int MaxFailedAttempts = 5;

    private readonly TimeProvider _timeProvider = timeProvider ?? TimeProvider.System;
    private readonly ConcurrentDictionary<string, TokenSlot> _slots = new(StringComparer.Ordinal);
    private readonly object _sync = new();

    public Task<IssuedOneTimeToken> IssueTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        TimeSpan lifetime,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(normalizedEmail))
        {
            throw new ArgumentException("Normalized email is required.", nameof(normalizedEmail));
        }

        if (lifetime <= TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(lifetime), "Token lifetime must be positive.");
        }

        var emailKey = NormalizeEmailKey(normalizedEmail);
        var slotKey = BuildSlotKey(purpose, emailKey);

        var rawOtp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString("D6");
        var salt = RandomNumberGenerator.GetBytes(16);
        var digest = ComputeDigest(purpose, emailKey, rawOtp, salt);
        var expiresAtUtc = _timeProvider.GetUtcNow().UtcDateTime.Add(lifetime);

        lock (_sync)
        {
            PurgeExpiredUnsafe();
            _slots[slotKey] = new TokenSlot(salt, digest, expiresAtUtc);
        }

        return Task.FromResult(new IssuedOneTimeToken(rawOtp, expiresAtUtc));
    }

    public Task<bool> ValidateTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        string rawToken,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(VerifyInternal(purpose, normalizedEmail, rawToken, consumeOnSuccess: false));

    public Task<bool> TryConsumeTokenAsync(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        string rawToken,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(VerifyInternal(purpose, normalizedEmail, rawToken, consumeOnSuccess: true));

    private bool VerifyInternal(
        OneTimeTokenPurpose purpose,
        string normalizedEmail,
        string rawToken,
        bool consumeOnSuccess)
    {
        if (string.IsNullOrWhiteSpace(normalizedEmail) || string.IsNullOrWhiteSpace(rawToken))
        {
            return false;
        }

        var emailKey = NormalizeEmailKey(normalizedEmail);
        var slotKey = BuildSlotKey(purpose, emailKey);
        var candidateToken = rawToken.Trim();
        var nowUtc = _timeProvider.GetUtcNow().UtcDateTime;

        lock (_sync)
        {
            if (!_slots.TryGetValue(slotKey, out var slot))
            {
                return false;
            }

            if (slot.ExpiresAtUtc <= nowUtc)
            {
                _slots.TryRemove(slotKey, out _);
                return false;
            }

            var candidateDigest = ComputeDigest(purpose, emailKey, candidateToken, slot.Salt);
            if (!CryptographicOperations.FixedTimeEquals(candidateDigest, slot.Digest))
            {
                slot.FailedAttempts++;
                if (slot.FailedAttempts >= MaxFailedAttempts)
                {
                    _slots.TryRemove(slotKey, out _);
                }

                return false;
            }

            if (consumeOnSuccess)
            {
                _slots.TryRemove(slotKey, out _);
            }

            return true;
        }
    }

    private void PurgeExpiredUnsafe()
    {
        var nowUtc = _timeProvider.GetUtcNow().UtcDateTime;
        foreach (var (key, slot) in _slots)
        {
            if (slot.ExpiresAtUtc <= nowUtc)
            {
                _slots.TryRemove(key, out _);
            }
        }
    }

    private static byte[] ComputeDigest(
        OneTimeTokenPurpose purpose,
        string emailKey,
        string rawToken,
        byte[] salt)
    {
        var payloadBytes = Encoding.UTF8.GetBytes($"{(int)purpose}:{emailKey}:{rawToken}");
        var buffer = new byte[salt.Length + payloadBytes.Length];
        Buffer.BlockCopy(salt, 0, buffer, 0, salt.Length);
        Buffer.BlockCopy(payloadBytes, 0, buffer, salt.Length, payloadBytes.Length);
        return SHA256.HashData(buffer);
    }

    private static string NormalizeEmailKey(string email) => email.Trim().ToLowerInvariant();

    private static string BuildSlotKey(OneTimeTokenPurpose purpose, string emailKey) =>
        $"{(int)purpose}:{emailKey}";

    private sealed class TokenSlot(byte[] salt, byte[] digest, DateTime expiresAtUtc)
    {
        public byte[] Salt { get; } = salt;
        public byte[] Digest { get; } = digest;
        public DateTime ExpiresAtUtc { get; } = expiresAtUtc;
        public int FailedAttempts { get; set; }
    }
}
