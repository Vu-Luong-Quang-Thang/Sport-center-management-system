namespace SmartGym.Domain.Constants;

public static class InvoiceStatuses
{
    public const string Pending = "pending";
    public const string Completed = "completed";
    public const string Cancelled = "cancelled";
    public const string Failed = "failed";
}

public static class PaymentMethods
{
    public const string Cash = "cash";
    public const string BankTransfer = "bank_transfer";

    public static bool IsSupported(string? value) =>
        value is Cash or BankTransfer;
}

