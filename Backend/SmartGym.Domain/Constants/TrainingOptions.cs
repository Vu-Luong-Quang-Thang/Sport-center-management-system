namespace SmartGym.Domain.Constants;

public sealed record OptionDefinition(string Value, string Label);

public static class TrainingGoals
{
    public const string WeightLoss = "weight_loss";
    public const string MuscleGain = "muscle_gain";
    public const string Endurance = "endurance";
    public const string Flexibility = "flexibility";
    public const string GeneralFitness = "general_fitness";
    public const string Competition = "competition";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(WeightLoss, "Giảm cân"),
        new(MuscleGain, "Tăng cơ"),
        new(Endurance, "Tăng sức bền"),
        new(Flexibility, "Dẻo dai & Phục hồi"),
        new(GeneralFitness, "Giữ dáng & Sức khỏe"),
        new(Competition, "Thi đấu")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is WeightLoss or MuscleGain or Endurance or Flexibility or GeneralFitness or Competition;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}

public static class TrainingLevels
{
    public const string Beginner = "beginner";
    public const string Intermediate = "intermediate";
    public const string Advanced = "advanced";
    public const string AllLevels = "all_levels";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(Beginner, "Cơ bản"),
        new(Intermediate, "Trung cấp"),
        new(Advanced, "Nâng cao"),
        new(AllLevels, "Mọi trình độ")
    ];

    public static bool IsSupported(string? value) =>
        TryResolveCanonical(value) is not null;

    public static string? Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return TryResolveCanonical(value) ?? value.Trim().ToLowerInvariant();
    }

    public static string? TryResolveCanonical(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return value.Trim().ToLowerInvariant() switch
        {
            Beginner or "cơ bản" => Beginner,
            Intermediate or "trung cấp" => Intermediate,
            Advanced or "nâng cao" => Advanced,
            AllLevels or "all levels" or "mọi trình độ" => AllLevels,
            _ => null
        };
    }
}

public static class ClassTypes
{
    public const string Group = "group";
    public const string Private = "private";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(Group, "Lớp nhóm"),
        new(Private, "Lớp riêng (1-1 / đặc thù)")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is Group or Private;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}

public static class RoomTypes
{
    public const string General = "general";
    public const string Studio = "studio";
    public const string Pool = "pool";
    public const string Court = "court";
    public const string Private = "private";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(General, "Phòng tập đa năng"),
        new(Studio, "Studio lớp nhóm"),
        new(Pool, "Hồ bơi"),
        new(Court, "Sân thi đấu"),
        new(Private, "Phòng tập riêng 1-1")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is General or Studio or Pool or Court or Private;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}

public static class PackageFacilityScopes
{
    public const string SingleFacility = "single_facility";
    public const string AllFacilities = "all_facilities";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(SingleFacility, "1 cơ sở cố định"),
        new(AllFacilities, "Toàn hệ thống cơ sở")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is SingleFacility or AllFacilities;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}

public static class SubscriptionChangeTypes
{
    public const string New = "new";
    public const string Renew = "renew";
    public const string Upgrade = "upgrade";
    public const string Downgrade = "downgrade";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(New, "Đăng ký mới"),
        new(Renew, "Gia hạn"),
        new(Upgrade, "Nâng cấp gói"),
        new(Downgrade, "Hạ cấp gói")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is New or Renew or Upgrade or Downgrade;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}

public static class InvoiceTypes
{
    public const string Membership = "membership";
    public const string Renew = "renew";
    public const string Upgrade = "upgrade";
    public const string Downgrade = "downgrade";
    public const string SinglePass = "single_pass";

    public static readonly IReadOnlyList<OptionDefinition> All =
    [
        new(Membership, "Gói hội viên"),
        new(Renew, "Gia hạn gói"),
        new(Upgrade, "Nâng cấp gói"),
        new(Downgrade, "Hạ cấp gói"),
        new(SinglePass, "Gói lẻ / Vé ngày")
    ];

    public static bool IsSupported(string? value) =>
        Normalize(value) is Membership or Renew or Upgrade or Downgrade or SinglePass;

    public static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim().ToLowerInvariant();
}
