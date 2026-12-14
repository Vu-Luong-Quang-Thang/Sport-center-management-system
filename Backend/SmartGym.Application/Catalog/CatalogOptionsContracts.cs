using SmartGym.Domain.Constants;

namespace SmartGym.Application.Catalog;

public sealed record CatalogOptionItem(string Value, string Label);

public sealed record CatalogOptionsResponse(
    IReadOnlyList<CatalogOptionItem> TrainingGoals,
    IReadOnlyList<CatalogOptionItem> TrainingLevels,
    IReadOnlyList<CatalogOptionItem> ClassTypes,
    IReadOnlyList<CatalogOptionItem> RoomTypes,
    IReadOnlyList<CatalogOptionItem> PackageFacilityScopes,
    IReadOnlyList<CatalogOptionItem> SubscriptionChangeTypes,
    IReadOnlyList<CatalogOptionItem> InvoiceTypes)
{
    public static CatalogOptionsResponse CreateDefault() => new(
        Map(Domain.Constants.TrainingGoals.All),
        Map(Domain.Constants.TrainingLevels.All),
        Map(Domain.Constants.ClassTypes.All),
        Map(Domain.Constants.RoomTypes.All),
        Map(Domain.Constants.PackageFacilityScopes.All),
        Map(Domain.Constants.SubscriptionChangeTypes.All),
        Map(Domain.Constants.InvoiceTypes.All));

    private static CatalogOptionItem[] Map(IReadOnlyList<OptionDefinition> source) =>
        source.Select(x => new CatalogOptionItem(x.Value, x.Label)).ToArray();
}
