using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class MemberRevenueReportExporterTests
{
    private readonly MemberRevenueReportExporter _exporter = new();

    [Fact]
    public void ExportRevenueReport_Xlsx_ProducesValidMultiSheetOpenXmlWorkbook()
    {
        var report = BuildSampleRevenueReport();

        var file = _exporter.ExportRevenueReport(report, ReportExportFormats.Xlsx);

        Assert.Equal(MemberRevenueReportExporter.XlsxContentType, file.ContentType);
        Assert.EndsWith(".xlsx", file.FileName, StringComparison.Ordinal);
        Assert.NotEmpty(file.Content);

        using var ms = new MemoryStream(file.Content);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);

        Assert.NotNull(zip.GetEntry("[Content_Types].xml"));
        Assert.NotNull(zip.GetEntry("xl/workbook.xml"));
        Assert.NotNull(zip.GetEntry("xl/styles.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet1.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet5.xml"));

        using var wbStream = zip.GetEntry("xl/workbook.xml")!.Open();
        var wbDoc = XDocument.Load(wbStream);
        var sheetNames = wbDoc.Descendants()
            .Where(e => e.Name.LocalName == "sheet")
            .Select(e => e.Attribute("name")?.Value ?? string.Empty)
            .ToArray();

        Assert.Equal(["Tong quan", "Theo thoi gian", "Phuong thuc TT", "Theo goi tap", "Theo bo mon", "Theo chu ky"], sheetNames);

        using var sheet1Stream = zip.GetEntry("xl/worksheets/sheet1.xml")!.Open();
        var sheet1Xml = new StreamReader(sheet1Stream, Encoding.UTF8).ReadToEnd();
        Assert.Contains("3500000", sheet1Xml);
        Assert.Contains("BÁO CÁO DOANH THU", sheet1Xml);
    }

    [Fact]
    public void ExportRevenueReport_Pdf_ProducesValidPdf14DocumentWithMultiPageSupport()
    {
        var report = BuildSampleRevenueReport(extraPackages: 45);

        var file = _exporter.ExportRevenueReport(report, ReportExportFormats.Pdf);

        Assert.Equal(MemberRevenueReportExporter.PdfContentType, file.ContentType);
        Assert.EndsWith(".pdf", file.FileName, StringComparison.Ordinal);

        var text = Encoding.ASCII.GetString(file.Content);
        Assert.StartsWith("%PDF-1.4\n", text, StringComparison.Ordinal);
        Assert.Contains("xref\n", text);
        Assert.Contains("startxref\n", text);
        Assert.EndsWith("%%EOF\n", text, StringComparison.Ordinal);
        Assert.Contains("3,500,000 VND", text);
        Assert.Contains("Trang 2 /", text); // pagination verified!
    }

    [Fact]
    public void ExportMemberReport_XlsxAndPdf_ProduceValidFiles()
    {
        var report = BuildSampleMemberReport();

        var xlsx = _exporter.ExportMemberReport(report, ReportExportFormats.Xlsx);
        Assert.Equal(MemberRevenueReportExporter.XlsxContentType, xlsx.ContentType);
        using (var zip = new ZipArchive(new MemoryStream(xlsx.Content), ZipArchiveMode.Read))
        {
            Assert.NotNull(zip.GetEntry("xl/worksheets/sheet5.xml"));
            using var s5 = new StreamReader(zip.GetEntry("xl/worksheets/sheet5.xml")!.Open(), Encoding.UTF8);
            Assert.Contains("Nguyen Van An", s5.ReadToEnd());
        }

        var pdf = _exporter.ExportMemberReport(report, ReportExportFormats.Pdf);
        Assert.Equal(MemberRevenueReportExporter.PdfContentType, pdf.ContentType);
        var pdfText = Encoding.ASCII.GetString(pdf.Content);
        Assert.StartsWith("%PDF-1.4\n", pdfText, StringComparison.Ordinal);
        Assert.Contains("SMARTGYM - BAO CAO HOI VIEN", pdfText);
        Assert.Contains("Nguyen Van An", pdfText);
        Assert.EndsWith("%%EOF\n", pdfText, StringComparison.Ordinal);
    }

    private static RevenueReportResponse BuildSampleRevenueReport(int extraPackages = 0)
    {
        var packages = new List<RevenueByPackageItem>
        {
            new("pkg-vip", "All Access VIP", "multi_sport", 3_500_000m, 2, 2, 100.0m)
        };
        for (var i = 1; i <= extraPackages; i++)
        {
            packages.Add(new RevenueByPackageItem($"pkg-{i}", $"Goi tap #{i}", "sport", 100_000m * i, 1, 1, 1.0m));
        }

        return new RevenueReportResponse(
            FromDate: new DateOnly(2026, 12, 1),
            ToDate: new DateOnly(2026, 12, 8),
            GroupBy: "day",
            GeneratedAtUtc: new DateTimeOffset(2026, 12, 8, 5, 0, 0, TimeSpan.Zero),
            Filters: new RevenueReportFilters(null, null, null),
            Summary: new RevenueReportSummary(3_500_000m, 2_000_000m, 75.0m, 2, 1_750_000m, 500_000m, 1, 0, 2, 150_000m),
            Timeline: [new RevenueTimelinePoint("2026-12-08", "08/12", new DateOnly(2026, 12, 8), new DateOnly(2026, 12, 8), 3_500_000m, 2)],
            ByPaymentMethod: [new RevenueByPaymentMethodItem("bank_transfer", "Chuyển khoản", 3_500_000m, 2, 100.0m)],
            ByPackage: packages,
            BySport: [new RevenueBySportItem(Guid.NewGuid(), "Yoga", 3_500_000m, 3_500_000m, 2, 100.0m)]);
    }

    private static MemberReportResponse BuildSampleMemberReport() =>
        new(
            FromDate: new DateOnly(2026, 12, 1),
            ToDate: new DateOnly(2026, 12, 8),
            GroupBy: "day",
            ExpiringWithinDays: 7,
            GeneratedAtUtc: new DateTimeOffset(2026, 12, 8, 5, 0, 0, TimeSpan.Zero),
            Filters: new MemberReportFilters(null, null),
            Summary: new MemberReportSummary(10, 9, 1, 3, 2, 50.0m, 7, 7, 1, 2, 1, 0, 0, 4, 42.9m),
            GrowthTimeline: [new MemberGrowthPoint("2026-12-08", "08/12", new DateOnly(2026, 12, 8), new DateOnly(2026, 12, 8), 1, 10, 1, 1)],
            SubscriptionStatusBreakdown: [new SubscriptionStatusBreakdownItem("active", "Đang hiệu lực", 7, 70.0m)],
            ByPackage: [new MemberPackageBreakdownItem("pkg-vip", "All Access VIP", "multi_sport", 7, 4, 7, 100.0m)],
            ExpiringSoonSubscriptions:
            [
                new ExpiringSubscriptionItem(
                    Guid.NewGuid(), Guid.NewGuid(), "Nguyen Van An", "HV001", "an@smartgym.com", "0901000001",
                    "pkg-vip", "All Access VIP", new DateOnly(2026, 12, 11), 3, true)
            ]);
}
