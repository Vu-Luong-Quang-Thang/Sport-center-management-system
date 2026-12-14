using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using SmartGym.Application.Common;
using SmartGym.Application.Reports;

namespace SmartGym.Infrastructure.Reports;

/// <summary>
/// Pure .NET OpenXML (.xlsx) and PDF 1.4 (.pdf) report generator with zero native/external library dependencies.
/// </summary>
public sealed class MemberRevenueReportExporter : IMemberRevenueReportExporter
{
    public const string PdfContentType = "application/pdf";
    public const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    public ReportFileResult ExportRevenueReport(RevenueReportResponse report, string format)
    {
        var stamp = $"{report.FromDate:yyyyMMdd}-{report.ToDate:yyyyMMdd}";
        return format == ReportExportFormats.Xlsx
            ? new ReportFileResult(
                BuildRevenueXlsx(report),
                XlsxContentType,
                $"smartgym-revenue-report-{stamp}.xlsx")
            : new ReportFileResult(
                BuildRevenuePdf(report),
                PdfContentType,
                $"smartgym-revenue-report-{stamp}.pdf");
    }

    public ReportFileResult ExportMemberReport(MemberReportResponse report, string format)
    {
        var stamp = $"{report.FromDate:yyyyMMdd}-{report.ToDate:yyyyMMdd}";
        return format == ReportExportFormats.Xlsx
            ? new ReportFileResult(
                BuildMemberXlsx(report),
                XlsxContentType,
                $"smartgym-member-report-{stamp}.xlsx")
            : new ReportFileResult(
                BuildMemberPdf(report),
                PdfContentType,
                $"smartgym-member-report-{stamp}.pdf");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // EXCEL (.xlsx) GENERATION (OOXML SpreadsheetML)
    // ═══════════════════════════════════════════════════════════════════════

    private static byte[] BuildRevenueXlsx(RevenueReportResponse r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);

        var summaryRows = new List<XlsxRow>
        {
            XlsxRow.Title("SMARTGYM — BÁO CÁO DOANH THU"),
            XlsxRow.Meta($"Kỳ báo cáo: {r.FromDate:dd/MM/yyyy} – {r.ToDate:dd/MM/yyyy} | Nhóm theo: {r.GroupBy} | Xuất lúc (UTC+7): {generatedLocal}"),
            XlsxRow.Empty(),
            XlsxRow.Header("Chỉ tiêu", "Giá trị"),
            XlsxRow.Data(Cell.Text("Tổng doanh thu thực thu (VND)"), Cell.Currency(r.Summary.TotalRevenue)),
            XlsxRow.Data(Cell.Text("Doanh thu kỳ trước (VND)"), Cell.Currency(r.Summary.PreviousPeriodRevenue)),
            XlsxRow.Data(Cell.Text("Tăng trưởng so với kỳ trước (%)"), r.Summary.RevenueGrowthPercent is { } g ? Cell.Percent(g) : Cell.Text("N/A")),
            XlsxRow.Data(Cell.Text("Số hóa đơn đã thanh toán"), Cell.Int(r.Summary.CompletedInvoiceCount)),
            XlsxRow.Data(Cell.Text("Giá trị trung bình / hóa đơn (VND)"), Cell.Currency(r.Summary.AverageInvoiceValue)),
            XlsxRow.Data(Cell.Text("Doanh thu chờ thanh toán (VND)"), Cell.Currency(r.Summary.PendingRevenue)),
            XlsxRow.Data(Cell.Text("Số hóa đơn chờ thanh toán"), Cell.Int(r.Summary.PendingInvoiceCount)),
            XlsxRow.Data(Cell.Text("Số hóa đơn hủy / lỗi"), Cell.Int(r.Summary.CancelledOrFailedInvoiceCount)),
            XlsxRow.Data(Cell.Text("Số hội viên đã thanh toán"), Cell.Int(r.Summary.DistinctPayingMembers)),
            XlsxRow.Data(Cell.Text("Tổng ưu đãi / chiết khấu (VND)"), Cell.Currency(r.Summary.TotalDiscountGiven)),
            XlsxRow.Data(Cell.Text("Số giao dịch đăng ký mới"), Cell.Int(r.PlanChanges?.NewSubscriptionsCount ?? 0)),
            XlsxRow.Data(Cell.Text("Số giao dịch gia hạn"), Cell.Int(r.PlanChanges?.RenewalsCount ?? 0)),
            XlsxRow.Data(Cell.Text("Số giao dịch nâng cấp gói"), Cell.Int(r.PlanChanges?.UpgradesCount ?? 0)),
            XlsxRow.Data(Cell.Text("Doanh thu từ nâng cấp gói (VND)"), Cell.Currency(r.PlanChanges?.UpgradeRevenue ?? 0m)),
        };

        var timelineRows = new List<XlsxRow>
        {
            XlsxRow.Title("DOANH THU THEO THỜI GIAN"),
            XlsxRow.Header("Kỳ", "Từ ngày", "Đến ngày", "Số hóa đơn", "Doanh thu (VND)"),
        };
        foreach (var pt in r.Timeline)
        {
            timelineRows.Add(XlsxRow.Data(
                Cell.Text(pt.Label),
                Cell.Text(pt.PeriodStart.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)),
                Cell.Text(pt.PeriodEnd.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)),
                Cell.Int(pt.InvoiceCount),
                Cell.Currency(pt.Revenue)));
        }

        var methodRows = new List<XlsxRow>
        {
            XlsxRow.Title("DOANH THU THEO PHƯƠNG THỨC THANH TOÁN"),
            XlsxRow.Header("Mã phương thức", "Phương thức", "Số hóa đơn", "Doanh thu (VND)", "Tỷ trọng (%)"),
        };
        foreach (var item in r.ByPaymentMethod)
        {
            methodRows.Add(XlsxRow.Data(
                Cell.Text(item.PaymentMethod),
                Cell.Text(item.DisplayName),
                Cell.Int(item.InvoiceCount),
                Cell.Currency(item.Revenue),
                Cell.Percent(item.SharePercent)));
        }

        var packageRows = new List<XlsxRow>
        {
            XlsxRow.Title("DOANH THU THEO GÓI TẬP"),
            XlsxRow.Header("Mã gói", "Tên gói tập", "Loại gói", "Số gói đăng ký", "Số hóa đơn", "Doanh thu (VND)", "Tỷ trọng (%)"),
        };
        foreach (var item in r.ByPackage)
        {
            packageRows.Add(XlsxRow.Data(
                Cell.Text(item.PackageId ?? "-"),
                Cell.Text(item.PackageName),
                Cell.Text(item.PackageType),
                Cell.Int(item.SubscriptionCount),
                Cell.Int(item.InvoiceCount),
                Cell.Currency(item.Revenue),
                Cell.Percent(item.SharePercent)));
        }

        var sportRows = new List<XlsxRow>
        {
            XlsxRow.Title("DOANH THU PHÂN BỔ THEO BỘ MÔN"),
            XlsxRow.Header("Bộ môn", "Số hóa đơn", "Doanh thu phân bổ (VND)", "Tổng giá trị hóa đơn liên quan (VND)", "Tỷ trọng (%)"),
        };
        foreach (var item in r.BySport)
        {
            sportRows.Add(XlsxRow.Data(
                Cell.Text(item.SportName),
                Cell.Int(item.InvoiceCount),
                Cell.Currency(item.AllocatedRevenue),
                Cell.Currency(item.GrossInvoiceRevenue),
                Cell.Percent(item.SharePercent)));
        }

        var billingCycleRows = new List<XlsxRow>
        {
            XlsxRow.Title("DOANH THU THEO CHU KỲ GÓI TẬP"),
            XlsxRow.Header("Chu kỳ", "Số lượt gói", "Số hội viên", "Doanh thu (VND)", "Tỷ trọng (%)"),
        };
        foreach (var item in r.ByBillingCycle ?? [])
        {
            billingCycleRows.Add(XlsxRow.Data(
                Cell.Text(item.DisplayName),
                Cell.Int(item.SubscriptionCount),
                Cell.Int(item.DistinctMembers),
                Cell.Currency(item.Revenue),
                Cell.Percent(item.SharePercent)));
        }

        return XlsxWorkbookBuilder.Build([
            new XlsxSheet("Tong quan", summaryRows, [40, 24]),
            new XlsxSheet("Theo thoi gian", timelineRows, [18, 14, 14, 14, 22]),
            new XlsxSheet("Phuong thuc TT", methodRows, [18, 24, 14, 22, 14]),
            new XlsxSheet("Theo goi tap", packageRows, [20, 28, 16, 16, 14, 22, 14]),
            new XlsxSheet("Theo bo mon", sportRows, [30, 14, 24, 30, 14]),
            new XlsxSheet("Theo chu ky", billingCycleRows, [30, 14, 14, 22, 14]),
        ]);
    }

    private static byte[] BuildMemberXlsx(MemberReportResponse r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);

        var summaryRows = new List<XlsxRow>
        {
            XlsxRow.Title("SMARTGYM — BÁO CÁO HỘI VIÊN & GÓI TẬP"),
            XlsxRow.Meta($"Kỳ báo cáo: {r.FromDate:dd/MM/yyyy} – {r.ToDate:dd/MM/yyyy} | Cảnh báo hết hạn: {r.ExpiringWithinDays} ngày | Xuất lúc (UTC+7): {generatedLocal}"),
            XlsxRow.Empty(),
            XlsxRow.Header("Chỉ tiêu", "Giá trị"),
            XlsxRow.Data(Cell.Text("Tổng số hội viên"), Cell.Int(r.Summary.TotalMembers)),
            XlsxRow.Data(Cell.Text("Tài khoản hội viên đang hoạt động"), Cell.Int(r.Summary.ActiveAccountMembers)),
            XlsxRow.Data(Cell.Text("Tài khoản hội viên bị khóa / ngừng"), Cell.Int(r.Summary.InactiveAccountMembers)),
            XlsxRow.Data(Cell.Text("Hội viên đăng ký mới trong kỳ"), Cell.Int(r.Summary.NewMembersInPeriod)),
            XlsxRow.Data(Cell.Text("Hội viên mới kỳ trước"), Cell.Int(r.Summary.PreviousPeriodNewMembers)),
            XlsxRow.Data(Cell.Text("Tăng trưởng hội viên mới (%)"), r.Summary.NewMemberGrowthPercent is { } g ? Cell.Percent(g) : Cell.Text("N/A")),
            XlsxRow.Data(Cell.Text("Hội viên đang có gói hiệu lực"), Cell.Int(r.Summary.MembersWithActiveSubscription)),
            XlsxRow.Data(Cell.Text("Tổng số gói đang hiệu lực"), Cell.Int(r.Summary.ActiveSubscriptionsCount)),
            XlsxRow.Data(Cell.Text($"Gói sắp hết hạn trong {r.ExpiringWithinDays} ngày"), Cell.Int(r.Summary.ExpiringSoonCount)),
            XlsxRow.Data(Cell.Text("Gói đã hết hạn"), Cell.Int(r.Summary.ExpiredSubscriptionsCount)),
            XlsxRow.Data(Cell.Text("Gói đang chờ thanh toán"), Cell.Int(r.Summary.PendingSubscriptionsCount)),
            XlsxRow.Data(Cell.Text("Gói đang tạm ngưng"), Cell.Int(r.Summary.SuspendedSubscriptionsCount)),
            XlsxRow.Data(Cell.Text("Gói đã hủy"), Cell.Int(r.Summary.CancelledSubscriptionsCount)),
            XlsxRow.Data(Cell.Text("Gói đăng ký mới trong kỳ"), Cell.Int(r.Summary.NewSubscriptionsInPeriod)),
            XlsxRow.Data(Cell.Text("Tỷ lệ hội viên gia hạn (%)"), Cell.Percent(r.Summary.RenewalRatePercent)),
            XlsxRow.Data(Cell.Text("Đăng ký mới trong kỳ (đã thanh toán)"), Cell.Int(r.PlanChanges?.NewSubscriptionsCount ?? 0)),
            XlsxRow.Data(Cell.Text("Gia hạn trong kỳ"), Cell.Int(r.PlanChanges?.RenewalsCount ?? 0)),
            XlsxRow.Data(Cell.Text("Nâng cấp gói trong kỳ"), Cell.Int(r.PlanChanges?.UpgradesCount ?? 0)),
            XlsxRow.Data(Cell.Text("Giá trị nâng cấp gói (VND)"), Cell.Currency(r.PlanChanges?.UpgradeRevenue ?? 0m)),
        };

        var growthRows = new List<XlsxRow>
        {
            XlsxRow.Title("TĂNG TRƯỞNG HỘI VIÊN THEO THỜI GIAN"),
            XlsxRow.Header("Kỳ", "Từ ngày", "Đến ngày", "Hội viên mới", "Tổng hội viên lũy kế", "Gói đăng ký mới", "Gói thanh toán thành công"),
        };
        foreach (var pt in r.GrowthTimeline)
        {
            growthRows.Add(XlsxRow.Data(
                Cell.Text(pt.Label),
                Cell.Text(pt.PeriodStart.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)),
                Cell.Text(pt.PeriodEnd.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)),
                Cell.Int(pt.NewMembers),
                Cell.Int(pt.CumulativeMembers),
                Cell.Int(pt.NewSubscriptions),
                Cell.Int(pt.CompletedSubscriptions)));
        }

        var statusRows = new List<XlsxRow>
        {
            XlsxRow.Title("PHÂN BỔ TRẠNG THÁI GÓI TẬP"),
            XlsxRow.Header("Mã trạng thái", "Trạng thái", "Số lượng", "Tỷ trọng (%)"),
        };
        foreach (var item in r.SubscriptionStatusBreakdown)
        {
            statusRows.Add(XlsxRow.Data(
                Cell.Text(item.Status),
                Cell.Text(item.DisplayName),
                Cell.Int(item.Count),
                Cell.Percent(item.SharePercent)));
        }

        var packageRows = new List<XlsxRow>
        {
            XlsxRow.Title("HỘI VIÊN THEO GÓI TẬP"),
            XlsxRow.Header("Mã gói", "Tên gói tập", "Loại gói", "Gói đang hiệu lực", "Đăng ký mới trong kỳ", "Hội viên đang tập", "Tỷ trọng (%)"),
        };
        foreach (var item in r.ByPackage)
        {
            packageRows.Add(XlsxRow.Data(
                Cell.Text(item.PackageId ?? "-"),
                Cell.Text(item.PackageName),
                Cell.Text(item.PackageType),
                Cell.Int(item.ActiveSubscriptions),
                Cell.Int(item.TotalSubscriptionsInPeriod),
                Cell.Int(item.ActiveMembers),
                Cell.Percent(item.SharePercent)));
        }

        var expiringRows = new List<XlsxRow>
        {
            XlsxRow.Title($"DANH SÁCH GÓI SẮP HẾT HẠN (TRONG {r.ExpiringWithinDays} NGÀY)"),
            XlsxRow.Header("Mã hội viên", "Họ và tên", "Email", "Số điện thoại", "Gói tập", "Ngày hết hạn", "Còn lại (ngày)", "Tự gia hạn"),
        };
        foreach (var item in r.ExpiringSoonSubscriptions)
        {
            expiringRows.Add(XlsxRow.Data(
                Cell.Text(item.MemberCode ?? "-"),
                Cell.Text(item.MemberName),
                Cell.Text(item.Email ?? "-"),
                Cell.Text(item.PhoneNumber ?? "-"),
                Cell.Text(item.PackageName),
                Cell.Text(item.EndDate.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture)),
                Cell.Int(item.DaysRemaining),
                Cell.Text(item.AutoRenew ? "Có" : "Không")));
        }

        var memberBillingCycleRows = new List<XlsxRow>
        {
            XlsxRow.Title("HỘI VIÊN THEO CHU KỲ ĐÓNG PHÍ"),
            XlsxRow.Header("Chu kỳ", "Số lượt gói", "Số hội viên", "Tổng giá trị (VND)", "Tỷ trọng (%)"),
        };
        foreach (var item in r.ByBillingCycle ?? [])
        {
            memberBillingCycleRows.Add(XlsxRow.Data(
                Cell.Text(item.DisplayName),
                Cell.Int(item.SubscriptionCount),
                Cell.Int(item.DistinctMembers),
                Cell.Currency(item.Revenue),
                Cell.Percent(item.SharePercent)));
        }

        return XlsxWorkbookBuilder.Build([
            new XlsxSheet("Tong quan", summaryRows, [40, 20]),
            new XlsxSheet("Tang truong", growthRows, [18, 14, 14, 15, 22, 18, 24]),
            new XlsxSheet("Trang thai goi", statusRows, [18, 22, 14, 14]),
            new XlsxSheet("Theo goi tap", packageRows, [20, 28, 16, 18, 20, 18, 14]),
            new XlsxSheet("Sap het han", expiringRows, [16, 26, 28, 16, 26, 14, 14, 12]),
            new XlsxSheet("Theo chu ky", memberBillingCycleRows, [30, 14, 14, 22, 14]),
        ]);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PDF 1.4 GENERATION (Pure .NET, zero native dependencies)
    // ═══════════════════════════════════════════════════════════════════════

    private static byte[] BuildRevenuePdf(RevenueReportResponse r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);
        var doc = new SimplePdfBuilder(
            title: "SMARTGYM - BAO CAO DOANH THU",
            subtitle: $"Ky bao cao: {r.FromDate:dd/MM/yyyy} - {r.ToDate:dd/MM/yyyy} | Nhom: {r.GroupBy} | Xuat luc (UTC+7): {generatedLocal}");

        var growthText = r.Summary.RevenueGrowthPercent is { } g
            ? $"{(g >= 0 ? "+" : "")}{g:0.0}%"
            : "N/A";

        doc.AddSectionTitle("1. TONG QUAN DOANH THU");
        doc.AddTable(
            ["Chi tieu", "Gia tri"],
            [330, 185],
            [false, true],
            [
                ["Tong doanh thu thuc thu", FormatVnd(r.Summary.TotalRevenue)],
                ["Doanh thu ky truoc", FormatVnd(r.Summary.PreviousPeriodRevenue)],
                ["Tang truong so voi ky truoc", growthText],
                ["So hoa don da thanh toan", r.Summary.CompletedInvoiceCount.ToString("N0", CultureInfo.InvariantCulture)],
                ["Gia tri trung binh / hoa don", FormatVnd(r.Summary.AverageInvoiceValue)],
                ["Doanh thu cho thanh toan", $"{FormatVnd(r.Summary.PendingRevenue)} ({r.Summary.PendingInvoiceCount} HD)"],
                ["Hoa don huy / loi", r.Summary.CancelledOrFailedInvoiceCount.ToString("N0", CultureInfo.InvariantCulture)],
                ["So hoi vien thanh toan", r.Summary.DistinctPayingMembers.ToString("N0", CultureInfo.InvariantCulture)],
                ["Tong uu dai / chiet khau", FormatVnd(r.Summary.TotalDiscountGiven)],
                ["Dang ky moi / Gia han / Nang cap", $"{r.PlanChanges?.NewSubscriptionsCount ?? 0} / {r.PlanChanges?.RenewalsCount ?? 0} / {r.PlanChanges?.UpgradesCount ?? 0}"],
                ["Doanh thu nang cap goi", FormatVnd(r.PlanChanges?.UpgradeRevenue ?? 0m)],
            ]);

        if ((r.ByBillingCycle?.Count ?? 0) > 0)
        {
            doc.AddSectionTitle("1B. DOANH THU THEO CHU KY GOI TAP");
            doc.AddTable(
                ["Chu ky", "So goi", "Hoi vien", "Doanh thu (VND)", "Ty trong"],
                [190, 65, 65, 130, 65],
                [false, true, true, true, true],
                r.ByBillingCycle!.Select(c => new[]
                {
                    c.DisplayName,
                    c.SubscriptionCount.ToString("N0", CultureInfo.InvariantCulture),
                    c.DistinctMembers.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(c.Revenue),
                    $"{c.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle("2. DOANH THU THEO PHUONG THUC THANH TOAN");
        if (r.ByPaymentMethod.Count == 0)
        {
            doc.AddParagraph("Khong co hoa don thanh toan thanh cong trong ky bao cao.");
        }
        else
        {
            doc.AddTable(
                ["Phuong thuc", "So HD", "Doanh thu (VND)", "Ty trong"],
                [215, 70, 150, 80],
                [false, true, true, true],
                r.ByPaymentMethod.Select(m => new[]
                {
                    m.DisplayName,
                    m.InvoiceCount.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(m.Revenue),
                    $"{m.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle("3. DOANH THU THEO GOI TAP");
        if (r.ByPackage.Count == 0)
        {
            doc.AddParagraph("Chua co du lieu doanh thu theo goi tap.");
        }
        else
        {
            doc.AddTable(
                ["Goi tap", "Loai", "So HD", "Doanh thu (VND)", "Ty trong"],
                [195, 75, 55, 125, 65],
                [false, false, true, true, true],
                r.ByPackage.Select(p => new[]
                {
                    p.PackageName,
                    p.PackageType,
                    p.InvoiceCount.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(p.Revenue),
                    $"{p.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle("4. DOANH THU PHAN BO THEO BO MON");
        if (r.BySport.Count == 0)
        {
            doc.AddParagraph("Chua co du lieu doanh thu theo bo mon.");
        }
        else
        {
            doc.AddTable(
                ["Bo mon", "So HD", "Doanh thu phan bo", "Ty trong"],
                [225, 65, 150, 75],
                [false, true, true, true],
                r.BySport.Select(s => new[]
                {
                    s.SportName,
                    s.InvoiceCount.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(s.AllocatedRevenue),
                    $"{s.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle("5. CHI TIET THEO THOI GIAN");
        var nonZeroOrAll = r.Timeline.Count <= 35
            ? r.Timeline
            : r.Timeline.Where(t => t.InvoiceCount > 0 || t.Revenue > 0).ToArray();
        if (nonZeroOrAll.Count == 0)
        {
            doc.AddParagraph("Khong co giao dich trong khoang thoi gian nay.");
        }
        else
        {
            doc.AddTable(
                ["Ky", "Tu ngay", "Den ngay", "So HD", "Doanh thu (VND)"],
                [115, 95, 95, 70, 140],
                [false, false, false, true, true],
                nonZeroOrAll.Select(t => new[]
                {
                    t.Label,
                    t.PeriodStart.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
                    t.PeriodEnd.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
                    t.InvoiceCount.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(t.Revenue)
                }).ToList());
        }

        return doc.ToPdfBytes();
    }

    private static byte[] BuildMemberPdf(MemberReportResponse r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);
        var doc = new SimplePdfBuilder(
            title: "SMARTGYM - BAO CAO HOI VIEN & GOI TAP",
            subtitle: $"Ky bao cao: {r.FromDate:dd/MM/yyyy} - {r.ToDate:dd/MM/yyyy} | Canh bao het han: {r.ExpiringWithinDays} ngay | Xuat luc: {generatedLocal}");

        var growthText = r.Summary.NewMemberGrowthPercent is { } g
            ? $"{(g >= 0 ? "+" : "")}{g:0.0}%"
            : "N/A";

        doc.AddSectionTitle("1. TONG QUAN HOI VIEN & GOI TAP");
        doc.AddTable(
            ["Chi tieu", "Gia tri"],
            [340, 175],
            [false, true],
            [
                ["Tong so hoi vien", r.Summary.TotalMembers.ToString("N0", CultureInfo.InvariantCulture)],
                ["Tai khoan hoat dong / Tam khoa", $"{r.Summary.ActiveAccountMembers:N0} / {r.Summary.InactiveAccountMembers:N0}"],
                ["Hoi vien dang ky moi trong ky", $"{r.Summary.NewMembersInPeriod:N0} (Ky truoc: {r.Summary.PreviousPeriodNewMembers:N0})"],
                ["Tang truong hoi vien moi", growthText],
                ["Hoi vien dang co goi hieu luc", r.Summary.MembersWithActiveSubscription.ToString("N0", CultureInfo.InvariantCulture)],
                ["Goi dang hieu luc / Sap het han", $"{r.Summary.ActiveSubscriptionsCount:N0} / {r.Summary.ExpiringSoonCount:N0}"],
                ["Goi cho thanh toan / Het han", $"{r.Summary.PendingSubscriptionsCount:N0} / {r.Summary.ExpiredSubscriptionsCount:N0}"],
                ["Goi tam ngung / Da huy", $"{r.Summary.SuspendedSubscriptionsCount:N0} / {r.Summary.CancelledSubscriptionsCount:N0}"],
                ["Goi dang ky moi trong ky", r.Summary.NewSubscriptionsInPeriod.ToString("N0", CultureInfo.InvariantCulture)],
                ["Ty le gia han goi", $"{r.Summary.RenewalRatePercent:0.0}%"],
                ["Moi / Gia han / Nang cap trong ky", $"{r.PlanChanges?.NewSubscriptionsCount ?? 0} / {r.PlanChanges?.RenewalsCount ?? 0} / {r.PlanChanges?.UpgradesCount ?? 0}"],
            ]);

        if ((r.ByBillingCycle?.Count ?? 0) > 0)
        {
            doc.AddSectionTitle("1B. HOI VIEN THEO CHU KY DONG PHI");
            doc.AddTable(
                ["Chu ky", "So goi", "Hoi vien", "Gia tri (VND)", "Ty trong"],
                [190, 65, 65, 130, 65],
                [false, true, true, true, true],
                r.ByBillingCycle!.Select(c => new[]
                {
                    c.DisplayName,
                    c.SubscriptionCount.ToString("N0", CultureInfo.InvariantCulture),
                    c.DistinctMembers.ToString("N0", CultureInfo.InvariantCulture),
                    FormatVnd(c.Revenue),
                    $"{c.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle("2. PHAN BO TRANG THAI GOI TAP");
        doc.AddTable(
            ["Trang thai", "So luong", "Ty trong"],
            [275, 120, 120],
            [false, true, true],
            r.SubscriptionStatusBreakdown.Select(s => new[]
            {
                s.DisplayName,
                s.Count.ToString("N0", CultureInfo.InvariantCulture),
                $"{s.SharePercent:0.0}%"
            }).ToList());

        doc.AddSectionTitle("3. HOI VIEN THEO GOI TAP");
        if (r.ByPackage.Count == 0)
        {
            doc.AddParagraph("Chua co goi tap nao dang hoat dong hoac dang ky trong ky.");
        }
        else
        {
            doc.AddTable(
                ["Goi tap", "Dang hieu luc", "DK trong ky", "Hoi vien", "Ty trong"],
                [215, 80, 75, 70, 75],
                [false, true, true, true, true],
                r.ByPackage.Select(p => new[]
                {
                    p.PackageName,
                    p.ActiveSubscriptions.ToString("N0", CultureInfo.InvariantCulture),
                    p.TotalSubscriptionsInPeriod.ToString("N0", CultureInfo.InvariantCulture),
                    p.ActiveMembers.ToString("N0", CultureInfo.InvariantCulture),
                    $"{p.SharePercent:0.0}%"
                }).ToList());
        }

        doc.AddSectionTitle($"4. DANH SACH GOI SAP HET HAN (TRONG {r.ExpiringWithinDays} NGAY)");
        if (r.ExpiringSoonSubscriptions.Count == 0)
        {
            doc.AddParagraph("Khong co hoi vien nao sap het han goi tap trong khoang thoi gian nay.");
        }
        else
        {
            doc.AddTable(
                ["Ma HV", "Ho ten", "Goi tap", "Het han", "Con lai"],
                [70, 150, 145, 80, 70],
                [false, false, false, false, true],
                r.ExpiringSoonSubscriptions.Select(e => new[]
                {
                    e.MemberCode ?? "-",
                    e.MemberName,
                    e.PackageName,
                    e.EndDate.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
                    $"{e.DaysRemaining} ngay"
                }).ToList());
        }

        return doc.ToPdfBytes();
    }

    private static string FormatVnd(decimal value) =>
        $"{Math.Round(value, 0, MidpointRounding.AwayFromZero).ToString("N0", CultureInfo.InvariantCulture)} VND";

    // ═══════════════════════════════════════════════════════════════════════
    // INTERNAL XLSX BUILDER
    // ═══════════════════════════════════════════════════════════════════════

    private enum CellKind { Text, Currency, Integer, Percent }

    private readonly record struct Cell(CellKind Kind, string? TextValue, decimal NumericValue)
    {
        public static Cell Text(string value) => new(CellKind.Text, value, 0m);
        public static Cell Currency(decimal value) => new(CellKind.Currency, null, value);
        public static Cell Int(int value) => new(CellKind.Integer, null, value);
        public static Cell Percent(decimal value) => new(CellKind.Percent, null, value);
    }

    private sealed record XlsxRow(int RowStyleOverride, Cell[] Cells)
    {
        public static XlsxRow Title(string text) => new(1, [Cell.Text(text)]);
        public static XlsxRow Meta(string text) => new(0, [Cell.Text(text)]);
        public static XlsxRow Empty() => new(0, []);
        public static XlsxRow Header(params string[] headers) => new(2, headers.Select(Cell.Text).ToArray());
        public static XlsxRow Data(params Cell[] cells) => new(-1, cells);
    }

    private sealed record XlsxSheet(string Name, IReadOnlyList<XlsxRow> Rows, IReadOnlyList<double> ColumnWidths);

    private static class XlsxWorkbookBuilder
    {
        private static readonly XNamespace MainNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        private static readonly XNamespace RelNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        private static readonly XNamespace PkgRelNs = "http://schemas.openxmlformats.org/package/2006/relationships";
        private static readonly XNamespace ContentTypesNs = "http://schemas.openxmlformats.org/package/2006/content-types";

        public static byte[] Build(IReadOnlyList<XlsxSheet> sheets)
        {
            using var ms = new MemoryStream();
            using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
            {
                WriteXml(zip, "[Content_Types].xml", BuildContentTypes(sheets.Count));
                WriteXml(zip, "_rels/.rels", BuildRootRels());
                WriteXml(zip, "xl/workbook.xml", BuildWorkbook(sheets));
                WriteXml(zip, "xl/_rels/workbook.xml.rels", BuildWorkbookRels(sheets.Count));
                WriteXml(zip, "xl/styles.xml", BuildStyles());

                for (var i = 0; i < sheets.Count; i++)
                {
                    WriteXml(zip, $"xl/worksheets/sheet{i + 1}.xml", BuildWorksheet(sheets[i]));
                }
            }

            return ms.ToArray();
        }

        private static XDocument BuildContentTypes(int sheetCount)
        {
            var overrides = new List<XElement>
            {
                new(ContentTypesNs + "Default", new XAttribute("Extension", "rels"), new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                new(ContentTypesNs + "Default", new XAttribute("Extension", "xml"), new XAttribute("ContentType", "application/xml")),
                new(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/workbook.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml")),
                new(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/styles.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml")),
            };

            for (var i = 1; i <= sheetCount; i++)
            {
                overrides.Add(new XElement(
                    ContentTypesNs + "Override",
                    new XAttribute("PartName", $"/xl/worksheets/sheet{i}.xml"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml")));
            }

            return new XDocument(new XDeclaration("1.0", "UTF-8", "yes"), new XElement(ContentTypesNs + "Types", overrides));
        }

        private static XDocument BuildRootRels() =>
            new(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(
                    PkgRelNs + "Relationships",
                    new XElement(
                        PkgRelNs + "Relationship",
                        new XAttribute("Id", "rId1"),
                        new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"),
                        new XAttribute("Target", "xl/workbook.xml"))));

        private static XDocument BuildWorkbook(IReadOnlyList<XlsxSheet> sheets)
        {
            var sheetElements = sheets.Select((s, idx) => new XElement(
                MainNs + "sheet",
                new XAttribute("name", SanitizeSheetName(s.Name)),
                new XAttribute("sheetId", idx + 1),
                new XAttribute(RelNs + "id", $"rId{idx + 1}")));

            return new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(
                    MainNs + "workbook",
                    new XAttribute(XNamespace.Xmlns + "r", RelNs),
                    new XElement(MainNs + "sheets", sheetElements)));
        }

        private static XDocument BuildWorkbookRels(int sheetCount)
        {
            var rels = new List<XElement>();
            for (var i = 1; i <= sheetCount; i++)
            {
                rels.Add(new XElement(
                    PkgRelNs + "Relationship",
                    new XAttribute("Id", $"rId{i}"),
                    new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"),
                    new XAttribute("Target", $"worksheets/sheet{i}.xml")));
            }

            rels.Add(new XElement(
                PkgRelNs + "Relationship",
                new XAttribute("Id", $"rId{sheetCount + 1}"),
                new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles"),
                new XAttribute("Target", "styles.xml")));

            return new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(PkgRelNs + "Relationships", rels));
        }

        private static XDocument BuildStyles()
        {
            // Style indices:
            // 0 = Normal
            // 1 = Title (bold 13pt emerald)
            // 2 = Header (bold white on dark emerald fill + thin border)
            // 3 = Data text (thin border)
            // 4 = Currency #,##0 (thin border)
            // 5 = Integer #,##0 (thin border)
            // 6 = Percent 0.0"%" (thin border)
            return new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(
                    MainNs + "styleSheet",
                    new XElement(
                        MainNs + "numFmts",
                        new XAttribute("count", 2),
                        new XElement(MainNs + "numFmt", new XAttribute("numFmtId", 164), new XAttribute("formatCode", "#,##0")),
                        new XElement(MainNs + "numFmt", new XAttribute("numFmtId", 165), new XAttribute("formatCode", "0.0\"%\""))),
                    new XElement(
                        MainNs + "fonts",
                        new XAttribute("count", 3),
                        new XElement(MainNs + "font",
                            new XElement(MainNs + "sz", new XAttribute("val", 11)),
                            new XElement(MainNs + "name", new XAttribute("val", "Calibri"))),
                        new XElement(MainNs + "font",
                            new XElement(MainNs + "b"),
                            new XElement(MainNs + "sz", new XAttribute("val", 13)),
                            new XElement(MainNs + "color", new XAttribute("rgb", "FF065F46")),
                            new XElement(MainNs + "name", new XAttribute("val", "Calibri"))),
                        new XElement(MainNs + "font",
                            new XElement(MainNs + "b"),
                            new XElement(MainNs + "sz", new XAttribute("val", 11)),
                            new XElement(MainNs + "color", new XAttribute("rgb", "FFFFFFFF")),
                            new XElement(MainNs + "name", new XAttribute("val", "Calibri")))),
                    new XElement(
                        MainNs + "fills",
                        new XAttribute("count", 3),
                        new XElement(MainNs + "fill", new XElement(MainNs + "patternFill", new XAttribute("patternType", "none"))),
                        new XElement(MainNs + "fill", new XElement(MainNs + "patternFill", new XAttribute("patternType", "gray125"))),
                        new XElement(MainNs + "fill",
                            new XElement(MainNs + "patternFill",
                                new XAttribute("patternType", "solid"),
                                new XElement(MainNs + "fgColor", new XAttribute("rgb", "FF065F46"))))),
                    new XElement(
                        MainNs + "borders",
                        new XAttribute("count", 2),
                        new XElement(MainNs + "border",
                            new XElement(MainNs + "left"),
                            new XElement(MainNs + "right"),
                            new XElement(MainNs + "top"),
                            new XElement(MainNs + "bottom"),
                            new XElement(MainNs + "diagonal")),
                        new XElement(MainNs + "border",
                            new XElement(MainNs + "left", new XAttribute("style", "thin"), new XElement(MainNs + "color", new XAttribute("rgb", "FFCBD5E1"))),
                            new XElement(MainNs + "right", new XAttribute("style", "thin"), new XElement(MainNs + "color", new XAttribute("rgb", "FFCBD5E1"))),
                            new XElement(MainNs + "top", new XAttribute("style", "thin"), new XElement(MainNs + "color", new XAttribute("rgb", "FFCBD5E1"))),
                            new XElement(MainNs + "bottom", new XAttribute("style", "thin"), new XElement(MainNs + "color", new XAttribute("rgb", "FFCBD5E1"))),
                            new XElement(MainNs + "diagonal"))),
                    new XElement(
                        MainNs + "cellXfs",
                        new XAttribute("count", 7),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 0)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 1), new XAttribute("fillId", 0), new XAttribute("borderId", 0), new XAttribute("applyFont", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 2), new XAttribute("fillId", 2), new XAttribute("borderId", 1), new XAttribute("applyFont", 1), new XAttribute("applyFill", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 164), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("applyNumberFormat", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 164), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("applyNumberFormat", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 165), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("applyNumberFormat", 1), new XAttribute("applyBorder", 1)))));
        }

        private static XDocument BuildWorksheet(XlsxSheet sheet)
        {
            var colsElement = new XElement(
                MainNs + "cols",
                sheet.ColumnWidths.Select((w, idx) => new XElement(
                    MainNs + "col",
                    new XAttribute("min", idx + 1),
                    new XAttribute("max", idx + 1),
                    new XAttribute("width", w.ToString("0.0", CultureInfo.InvariantCulture)),
                    new XAttribute("customWidth", 1))));

            var rowElements = new List<XElement>(sheet.Rows.Count);
            for (var rIdx = 0; rIdx < sheet.Rows.Count; rIdx++)
            {
                var row = sheet.Rows[rIdx];
                var rowNum = rIdx + 1;
                var cellElements = new List<XElement>(row.Cells.Length);

                for (var cIdx = 0; cIdx < row.Cells.Length; cIdx++)
                {
                    var cell = row.Cells[cIdx];
                    var cellRef = $"{ColumnLetters(cIdx)}{rowNum}";
                    var style = row.RowStyleOverride >= 0
                        ? row.RowStyleOverride
                        : cell.Kind switch
                        {
                            CellKind.Currency => 4,
                            CellKind.Integer => 5,
                            CellKind.Percent => 6,
                            _ => 3
                        };

                    if (cell.Kind == CellKind.Text)
                    {
                        cellElements.Add(new XElement(
                            MainNs + "c",
                            new XAttribute("r", cellRef),
                            new XAttribute("t", "inlineStr"),
                            new XAttribute("s", style),
                            new XElement(MainNs + "is", new XElement(MainNs + "t", SanitizeXmlText(cell.TextValue ?? string.Empty)))));
                    }
                    else
                    {
                        cellElements.Add(new XElement(
                            MainNs + "c",
                            new XAttribute("r", cellRef),
                            new XAttribute("s", style),
                            new XElement(MainNs + "v", cell.NumericValue.ToString(CultureInfo.InvariantCulture))));
                    }
                }

                rowElements.Add(new XElement(MainNs + "row", new XAttribute("r", rowNum), cellElements));
            }

            return new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(
                    MainNs + "worksheet",
                    colsElement,
                    new XElement(MainNs + "sheetData", rowElements)));
        }

        private static void WriteXml(ZipArchive zip, string path, XDocument doc)
        {
            var entry = zip.CreateEntry(path, CompressionLevel.Optimal);
            using var stream = entry.Open();
            using var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
            doc.Save(writer, SaveOptions.DisableFormatting);
        }

        private static string ColumnLetters(int zeroBasedIndex)
        {
            var sb = new StringBuilder();
            var idx = zeroBasedIndex;
            while (idx >= 0)
            {
                sb.Insert(0, (char)('A' + (idx % 26)));
                idx = (idx / 26) - 1;
            }
            return sb.ToString();
        }

        private static string SanitizeSheetName(string name)
        {
            var cleaned = new string(name.Where(c => c is not (':' or '\\' or '/' or '?' or '*' or '[' or ']')).ToArray()).Trim();
            if (cleaned.Length == 0) cleaned = "Report";
            return cleaned.Length > 31 ? cleaned[..31] : cleaned;
        }

        private static string SanitizeXmlText(string input)
        {
            var sb = new StringBuilder(input.Length);
            foreach (var ch in input)
            {
                if (ch is '\t' or '\n' or '\r' || (ch >= 0x20 && ch <= 0xD7FF) || (ch >= 0xE000 && ch <= 0xFFFD))
                {
                    sb.Append(ch);
                }
            }
            return sb.ToString();
        }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // INTERNAL PDF 1.4 BUILDER (A4 portrait, Helvetica / Helvetica-Bold)
    // ═══════════════════════════════════════════════════════════════════════

    private sealed class SimplePdfBuilder
    {
        private const float PageWidth = 595f;
        private const float PageHeight = 842f;
        private const float MarginX = 40f;
        private const float TopY = 800f;
        private const float BottomMarginY = 55f;

        private readonly List<StringBuilder> _pages = [];
        private StringBuilder _current = new();
        private float _y;

        public SimplePdfBuilder(string title, string subtitle)
        {
            StartNewPage();
            DrawHeaderBanner(title, subtitle);
        }

        public void AddSectionTitle(string heading)
        {
            EnsureSpace(38f);
            _y -= 10f;
            _current.AppendLine("0.02 0.37 0.27 rg");
            DrawText(MarginX, _y, heading, bold: true, size: 11f);
            _current.AppendLine("0.09 0.14 0.20 rg");
            _y -= 5f;
            DrawLine(MarginX, _y, PageWidth - MarginX, _y, 0.8f, "0.80 0.85 0.90 RG");
            _y -= 12f;
        }

        public void AddParagraph(string text)
        {
            EnsureSpace(20f);
            DrawText(MarginX, _y, text, bold: false, size: 9.5f);
            _y -= 16f;
        }

        public void AddTable(string[] headers, float[] colWidths, bool[] rightAlign, List<string[]> rows)
        {
            const float headerHeight = 20f;
            const float rowHeight = 18f;
            var tableWidth = colWidths.Sum();

            EnsureSpace(headerHeight + rowHeight + 8f);
            DrawTableHeader(headers, colWidths, rightAlign, tableWidth, headerHeight);

            for (var r = 0; r < rows.Count; r++)
            {
                if (_y - rowHeight < BottomMarginY)
                {
                    StartNewPage();
                    DrawTableHeader(headers, colWidths, rightAlign, tableWidth, headerHeight);
                }

                var rowBottom = _y - rowHeight;
                if (r % 2 == 1)
                {
                    _current.AppendLine(FormattableString.Invariant(
                        $"0.96 0.98 0.97 rg {MarginX:0.##} {rowBottom:0.##} {tableWidth:0.##} {rowHeight:0.##} re f"));
                }

                _current.AppendLine("0.10 0.14 0.20 rg");
                var x = MarginX;
                for (var c = 0; c < colWidths.Length; c++)
                {
                    var val = c < rows[r].Length ? rows[r][c] : string.Empty;
                    DrawClippedCell(x, rowBottom + 5f, colWidths[c], val, bold: false, size: 8.8f, rightAlign[c]);
                    x += colWidths[c];
                }

                DrawLine(MarginX, rowBottom, MarginX + tableWidth, rowBottom, 0.4f, "0.88 0.91 0.94 RG");
                _y = rowBottom;
            }

            _y -= 10f;
        }

        public byte[] ToPdfBytes()
        {
            // Add page numbers on all pages
            var totalPages = _pages.Count;
            for (var i = 0; i < totalPages; i++)
            {
                var p = _pages[i];
                p.AppendLine("0.45 0.50 0.56 rg");
                var footer = ToAsciiSafe($"SmartGym SCMS  |  Trang {i + 1} / {totalPages}");
                p.AppendLine(FormattableString.Invariant(
                    $"BT /F1 8 Tf {MarginX:0.##} 28 Td ({EscapePdfString(footer)}) Tj ET"));
            }

            // Object layout:
            // 1: Catalog
            // 2: Pages
            // 3: Font F1 (Helvetica)
            // 4: Font F2 (Helvetica-Bold)
            // For each page i (0..N-1):
            //   pageObjId    = 5 + i*2
            //   contentObjId = 6 + i*2
            var totalObjects = 4 + (totalPages * 2);
            var offsets = new long[totalObjects + 1];

            using var ms = new MemoryStream();
            WriteAscii(ms, "%PDF-1.4\n");
            ms.Write([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]);

            // 1: Catalog
            offsets[1] = ms.Position;
            WriteAscii(ms, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

            // 2: Pages
            var kids = string.Join(" ", Enumerable.Range(0, totalPages).Select(i => $"{5 + (i * 2)} 0 R"));
            offsets[2] = ms.Position;
            WriteAscii(ms, $"2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {totalPages} >>\nendobj\n");

            // 3 & 4: Built-in Type1 Fonts
            offsets[3] = ms.Position;
            WriteAscii(ms, "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n");
            offsets[4] = ms.Position;
            WriteAscii(ms, "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n");

            for (var i = 0; i < totalPages; i++)
            {
                var pageObjId = 5 + (i * 2);
                var contentObjId = 6 + (i * 2);
                var streamBytes = Encoding.ASCII.GetBytes(_pages[i].ToString());

                offsets[pageObjId] = ms.Position;
                WriteAscii(
                    ms,
                    $"{pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {contentObjId} 0 R >>\nendobj\n");

                offsets[contentObjId] = ms.Position;
                WriteAscii(ms, $"{contentObjId} 0 obj\n<< /Length {streamBytes.Length} >>\nstream\n");
                ms.Write(streamBytes, 0, streamBytes.Length);
                WriteAscii(ms, "\nendstream\nendobj\n");
            }

            var xrefPos = ms.Position;
            WriteAscii(ms, $"xref\n0 {totalObjects + 1}\n");
            WriteAscii(ms, "0000000000 65535 f \n");
            for (var id = 1; id <= totalObjects; id++)
            {
                WriteAscii(ms, $"{offsets[id]:D10} 00000 n \n");
            }

            WriteAscii(ms, $"trailer\n<< /Size {totalObjects + 1} /Root 1 0 R >>\nstartxref\n{xrefPos}\n%%EOF\n");
            return ms.ToArray();
        }

        private void StartNewPage()
        {
            _current = new StringBuilder();
            _pages.Add(_current);
            _y = TopY;
        }

        private void EnsureSpace(float needed)
        {
            if (_y - needed < BottomMarginY)
            {
                StartNewPage();
            }
        }

        private void DrawHeaderBanner(string title, string subtitle)
        {
            const float bannerHeight = 52f;
            var bannerBottom = _y - bannerHeight;
            var width = PageWidth - (MarginX * 2);

            _current.AppendLine(FormattableString.Invariant(
                $"0.02 0.37 0.27 rg {MarginX:0.##} {bannerBottom:0.##} {width:0.##} {bannerHeight:0.##} re f"));

            _current.AppendLine("1 1 1 rg");
            DrawText(MarginX + 14f, _y - 22f, title, bold: true, size: 13.5f);
            _current.AppendLine("0.82 0.96 0.90 rg");
            DrawText(MarginX + 14f, _y - 39f, subtitle, bold: false, size: 8.5f);
            _current.AppendLine("0.10 0.14 0.20 rg");

            _y = bannerBottom - 14f;
        }

        private void DrawTableHeader(string[] headers, float[] colWidths, bool[] rightAlign, float tableWidth, float height)
        {
            var bottom = _y - height;
            _current.AppendLine(FormattableString.Invariant(
                $"0.06 0.09 0.16 rg {MarginX:0.##} {bottom:0.##} {tableWidth:0.##} {height:0.##} re f"));
            _current.AppendLine("1 1 1 rg");

            var x = MarginX;
            for (var c = 0; c < headers.Length; c++)
            {
                DrawClippedCell(x, bottom + 6f, colWidths[c], headers[c], bold: true, size: 8.8f, rightAlign[c]);
                x += colWidths[c];
            }

            _current.AppendLine("0.10 0.14 0.20 rg");
            _y = bottom;
        }

        private void DrawClippedCell(float x, float baselineY, float width, string rawText, bool bold, float size, bool rightAlign)
        {
            var safe = ToAsciiSafe(rawText);
            var approxCharWidth = size * 0.53f;
            var maxChars = Math.Max(4, (int)((width - 10f) / approxCharWidth));
            if (safe.Length > maxChars)
            {
                safe = safe[..(maxChars - 2)] + "..";
            }

            var textX = rightAlign
                ? Math.Max(x + 4f, x + width - 6f - (safe.Length * approxCharWidth))
                : x + 6f;

            DrawText(textX, baselineY, safe, bold, size);
        }

        private void DrawText(float x, float y, string text, bool bold, float size)
        {
            var safe = EscapePdfString(ToAsciiSafe(text));
            var font = bold ? "/F2" : "/F1";
            _current.AppendLine(FormattableString.Invariant(
                $"BT {font} {size:0.##} Tf {x:0.##} {y:0.##} Td ({safe}) Tj ET"));
        }

        private void DrawLine(float x1, float y1, float x2, float y2, float lineWidth, string strokeColor)
        {
            _current.AppendLine(FormattableString.Invariant(
                $"{strokeColor} {lineWidth:0.##} w {x1:0.##} {y1:0.##} m {x2:0.##} {y2:0.##} l S"));
        }

        private static string ToAsciiSafe(string input)
        {
            if (string.IsNullOrEmpty(input))
                return string.Empty;

            var replaced = input
                .Replace('đ', 'd')
                .Replace('Đ', 'D')
                .Replace('–', '-')
                .Replace('—', '-');

            var decomposed = replaced.Normalize(NormalizationForm.FormD);
            var sb = new StringBuilder(decomposed.Length);
            foreach (var ch in decomposed)
            {
                var cat = CharUnicodeInfo.GetUnicodeCategory(ch);
                if (cat == UnicodeCategory.NonSpacingMark)
                    continue;
                sb.Append(ch is >= (char)32 and <= (char)126 ? ch : ' ');
            }

            return sb.ToString();
        }

        private static string EscapePdfString(string text) =>
            text.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");

        private static void WriteAscii(Stream stream, string text)
        {
            var bytes = Encoding.ASCII.GetBytes(text);
            stream.Write(bytes, 0, bytes.Length);
        }
    }
}
