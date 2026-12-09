using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using SmartGym.Application.Reports;
using SmartGym.Infrastructure.Reports;

namespace SmartGym.Tests.Reports;

public sealed class ClassReportExporterTests
{
    private readonly ClassReportExporter _exporter = new();

    [Fact]
    public void Export_Xlsx_ProducesValidOpenXmlWorkbookWithAllFiveSheets()
    {
        var report = BuildSampleReport(extraClasses: 5);

        var file = _exporter.Export(report, ClassReportExportFormats.Xlsx);

        Assert.Equal(ClassReportExporter.XlsxContentType, file.ContentType);
        Assert.EndsWith(".xlsx", file.FileName, StringComparison.Ordinal);
        Assert.True(file.Content.Length > 1000);

        using var ms = new MemoryStream(file.Content);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);

        Assert.NotNull(zip.GetEntry("[Content_Types].xml"));
        Assert.NotNull(zip.GetEntry("xl/workbook.xml"));
        Assert.NotNull(zip.GetEntry("xl/styles.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet1.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet2.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet3.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet4.xml"));
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet5.xml"));

        using var wbStream = zip.GetEntry("xl/workbook.xml")!.Open();
        var wbXml = XDocument.Load(wbStream);
        var sheetNames = wbXml.Descendants()
            .Where(e => e.Name.LocalName == "sheet")
            .Select(e => e.Attribute("name")?.Value ?? string.Empty)
            .ToArray();

        Assert.Equal(
            ["Tong quan", "Theo bo mon", "Co so va Phong", "Gio cao diem", "Ty le lap day lop"],
            sheetNames);

        using var sheet5Stream = zip.GetEntry("xl/worksheets/sheet5.xml")!.Open();
        var sheet5Xml = new StreamReader(sheet5Stream, Encoding.UTF8).ReadToEnd();
        Assert.Contains("Morning Yoga", sheet5Xml);
        Assert.Contains("Studio A", sheet5Xml);
    }

    [Fact]
    public void Export_Pdf_ProducesValidPdf14DocumentWithMultiPageSupport()
    {
        var report = BuildSampleReport(extraClasses: 45);

        var file = _exporter.Export(report, ClassReportExportFormats.Pdf);

        Assert.Equal(ClassReportExporter.PdfContentType, file.ContentType);
        Assert.EndsWith(".pdf", file.FileName, StringComparison.Ordinal);

        var text = Encoding.ASCII.GetString(file.Content);
        Assert.StartsWith("%PDF-1.4\n", text, StringComparison.Ordinal);
        Assert.Contains("xref\n", text);
        Assert.Contains("startxref\n", text);
        Assert.EndsWith("%%EOF\n", text, StringComparison.Ordinal);
        Assert.Contains("SMARTGYM - BAO CAO HIEU SUAT LOP HOC", text);
        Assert.Contains("Morning Yoga", text);
        Assert.Contains("Trang 2 /", text);
    }

    [Fact]
    public void Export_Csv_ProducesUtf8CsvWithSummaryMetrics()
    {
        var report = BuildSampleReport(extraClasses: 0);

        var file = _exporter.Export(report, ClassReportExportFormats.Csv);

        Assert.Equal(ClassReportExporter.CsvContentType, file.ContentType);
        Assert.EndsWith(".csv", file.FileName, StringComparison.Ordinal);

        var csv = Encoding.UTF8.GetString(file.Content);
        Assert.Contains("total_classes,active_classes,pending_classes,rejected_classes,cancelled_classes,capacity,current_enrolled,occupancy_percent", csv);
        Assert.Contains("18:00 - 19:00", csv);
    }

    [Fact]
    public void Export_WithEmptyReport_SucceedsSafelyForAllFormats()
    {
        var empty = ClassReportAggregator.BuildSummary(
            new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 12, 8, 0, 0, 0, DateTimeKind.Utc),
            new DateOnly(2026, 12, 1),
            new DateOnly(2026, 12, 7),
            new DateTimeOffset(2026, 12, 8, 5, 0, 0, TimeSpan.Zero),
            new ClassReportFilters(null, null, null, null),
            []);

        var pdf = _exporter.Export(empty, ClassReportExportFormats.Pdf);
        var xlsx = _exporter.Export(empty, ClassReportExportFormats.Xlsx);
        var csv = _exporter.Export(empty, ClassReportExportFormats.Csv);

        Assert.StartsWith("%PDF-1.4\n", Encoding.ASCII.GetString(pdf.Content), StringComparison.Ordinal);
        using var zip = new ZipArchive(new MemoryStream(xlsx.Content), ZipArchiveMode.Read);
        Assert.NotNull(zip.GetEntry("xl/worksheets/sheet1.xml"));
        Assert.Contains("0,0,0,0,0,0,0,0", Encoding.UTF8.GetString(csv.Content));
    }

    private static ClassReportSummary BuildSampleReport(int extraClasses)
    {
        var yogaId = Guid.NewGuid();
        var centralId = Guid.NewGuid();
        var records = new List<ClassReportRecord>
        {
            new(
                Guid.NewGuid(),
                "Morning Yoga",
                yogaId,
                "Yoga",
                centralId,
                "Central",
                "Studio A",
                Guid.NewGuid(),
                "Nguyen Van Coach",
                new DateTimeOffset(2026, 12, 5, 11, 0, 0, TimeSpan.Zero),
                60,
                20,
                16,
                true,
                "approved")
        };

        for (var i = 1; i <= extraClasses; i++)
        {
            records.Add(new ClassReportRecord(
                Guid.NewGuid(),
                $"Class #{i}",
                yogaId,
                "Yoga",
                centralId,
                "Central",
                "Studio B",
                null,
                null,
                new DateTimeOffset(2026, 12, 6, 1, 0, 0, TimeSpan.Zero).AddHours(i % 10),
                60,
                15,
                i % 15,
                true,
                "approved"));
        }

        return ClassReportAggregator.BuildSummary(
            new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc),
            new DateTime(2026, 12, 9, 0, 0, 0, DateTimeKind.Utc),
            new DateOnly(2026, 12, 1),
            new DateOnly(2026, 12, 8),
            new DateTimeOffset(2026, 12, 8, 5, 0, 0, TimeSpan.Zero),
            new ClassReportFilters(null, null, null, null),
            records);
    }
}
