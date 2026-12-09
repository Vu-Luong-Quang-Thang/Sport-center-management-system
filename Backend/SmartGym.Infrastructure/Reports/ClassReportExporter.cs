using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;
using SmartGym.Application.Common;
using SmartGym.Application.Reports;

namespace SmartGym.Infrastructure.Reports;

/// <summary>
/// Pure .NET OpenXML (.xlsx), PDF 1.4 (.pdf), and UTF-8 CSV (.csv) exporter for Class Utilization Reports
/// with zero external/native dependencies.
/// </summary>
public sealed class ClassReportExporter : IClassReportExporter
{
    public const string PdfContentType = "application/pdf";
    public const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    public const string CsvContentType = "text/csv; charset=utf-8";

    public ClassReportFileResult Export(ClassReportSummary summary, string format)
    {
        ArgumentNullException.ThrowIfNull(summary);

        var stamp = $"{summary.FromDate:yyyyMMdd}-{summary.ToDate:yyyyMMdd}";
        return format switch
        {
            ClassReportExportFormats.Xlsx => new ClassReportFileResult(
                BuildXlsx(summary),
                XlsxContentType,
                $"smartgym-class-report-{stamp}.xlsx"),
            ClassReportExportFormats.Csv => new ClassReportFileResult(
                BuildCsv(summary),
                CsvContentType,
                $"smartgym-class-report-{stamp}.csv"),
            _ => new ClassReportFileResult(
                BuildPdf(summary),
                PdfContentType,
                $"smartgym-class-report-{stamp}.pdf")
        };
    }

    public static byte[] BuildCsvBytes(ClassReportSummary summary) => BuildCsv(summary);

    private static byte[] BuildCsv(ClassReportSummary data)
    {
        var sb = new StringBuilder();
        sb.AppendLine("from_utc,to_utc,total_classes,active_classes,pending_classes,rejected_classes,cancelled_classes,capacity,current_enrolled,occupancy_percent,average_class_fill_rate_percent,cancellation_rate_percent,peak_hour_slot,peak_hour_occupancy_percent");
        var peakSlot = EscapeCsvField(data.PeakHour?.TimeSlotLabel ?? "-");
        var peakOcc = data.PeakHour?.OccupancyPercent ?? 0m;
        sb.AppendLine(string.Create(
            CultureInfo.InvariantCulture,
            $"{data.FromUtc:O},{data.ToUtc:O},{data.TotalClasses},{data.ActiveClasses},{data.PendingClasses},{data.RejectedClasses},{data.CancelledClasses},{data.Capacity},{data.CurrentEnrolled},{data.OccupancyPercent},{data.AverageClassFillRatePercent},{data.CancellationRatePercent},{peakSlot},{peakOcc}"));
        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    private static string EscapeCsvField(string value)
    {
        if (!value.Contains(',') && !value.Contains('"') && !value.Contains('\n') && !value.Contains('\r'))
        {
            return value;
        }

        return $"\"{value.Replace("\"", "\"\"", StringComparison.Ordinal)}\"";
    }

    // ═══════════════════════════════════════════════════════════════════════
    // EXCEL (.xlsx) GENERATION (OOXML SpreadsheetML)
    // ═══════════════════════════════════════════════════════════════════════

    private static byte[] BuildXlsx(ClassReportSummary r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);

        var summaryRows = new List<XlsxRow>
        {
            XlsxRow.Title("SMARTGYM — BÁO CÁO HIỆU SUẤT LỚP HỌC & CÔNG SUẤT SỬ DỤNG"),
            XlsxRow.Meta($"Kỳ báo cáo: {r.FromDate:dd/MM/yyyy} – {r.ToDate:dd/MM/yyyy} | Xuất lúc (UTC+7): {generatedLocal}"),
            XlsxRow.Empty(),
            XlsxRow.Header("Chỉ tiêu", "Giá trị"),
            XlsxRow.Data(Cell.Text("Tổng số lớp trong kỳ"), Cell.Int(r.TotalClasses)),
            XlsxRow.Data(Cell.Text("Lớp đang hoạt động (Đã duyệt)"), Cell.Int(r.ActiveClasses)),
            XlsxRow.Data(Cell.Text("Đề xuất chờ duyệt"), Cell.Int(r.PendingClasses)),
            XlsxRow.Data(Cell.Text("Đề xuất bị từ chối"), Cell.Int(r.RejectedClasses)),
            XlsxRow.Data(Cell.Text("Lớp đã hủy"), Cell.Int(r.CancelledClasses)),
            XlsxRow.Data(Cell.Text("Tổng sức chứa lớp hoạt động"), Cell.Int(r.Capacity)),
            XlsxRow.Data(Cell.Text("Tổng lượt đã đăng ký (lớp hoạt động)"), Cell.Int(r.CurrentEnrolled)),
            XlsxRow.Data(Cell.Text("Tỷ lệ lấp đầy tổng thể (%)"), Cell.Percent(r.OccupancyPercent)),
            XlsxRow.Data(Cell.Text("Tỷ lệ lấp đầy trung bình / lớp (%)"), Cell.Percent(r.AverageClassFillRatePercent)),
            XlsxRow.Data(Cell.Text("Số lớp đầy chỗ (100%)"), Cell.Int(r.FullClassesCount)),
            XlsxRow.Data(Cell.Text("Số lớp chưa có học viên"), Cell.Int(r.EmptyClassesCount)),
            XlsxRow.Data(Cell.Text("Tỷ lệ hủy lớp (%)"), Cell.Percent(r.CancellationRatePercent)),
            XlsxRow.Data(Cell.Text("Tỷ lệ từ chối đề xuất (%)"), Cell.Percent(r.ProposalRejectionRatePercent)),
            XlsxRow.Data(Cell.Text("Khung giờ cao điểm (UTC+7)"), Cell.Text(r.PeakHour?.TimeSlotLabel ?? "Chưa có dữ liệu")),
            XlsxRow.Data(Cell.Text("Tỷ lệ lấp đầy giờ cao điểm (%)"), Cell.Percent(r.PeakHour?.OccupancyPercent ?? 0m))
        };

        var sportRows = new List<XlsxRow>
        {
            XlsxRow.Title("HIỆU SUẤT LẤP ĐẦY THEO BỘ MÔN (CHỈ LỚP ĐÃ DUYỆT)"),
            XlsxRow.Header("Bộ môn", "Số lớp hoạt động", "Sức chứa", "Đã đăng ký", "Tỷ lệ lấp đầy (%)")
        };
        foreach (var s in r.BySport)
        {
            sportRows.Add(XlsxRow.Data(
                Cell.Text(s.Name),
                Cell.Int(s.ActiveClasses),
                Cell.Int(s.Capacity),
                Cell.Int(s.CurrentEnrolled),
                Cell.Percent(s.OccupancyPercent)));
        }

        var facilityRoomRows = new List<XlsxRow>
        {
            XlsxRow.Title("CÔNG SUẤT THEO CƠ SỞ"),
            XlsxRow.Header("Cơ sở", "Số lớp hoạt động", "Sức chứa", "Đã đăng ký", "Tỷ lệ lấp đầy (%)")
        };
        foreach (var f in r.ByFacility)
        {
            facilityRoomRows.Add(XlsxRow.Data(
                Cell.Text(f.Name),
                Cell.Int(f.ActiveClasses),
                Cell.Int(f.Capacity),
                Cell.Int(f.CurrentEnrolled),
                Cell.Percent(f.OccupancyPercent)));
        }

        facilityRoomRows.Add(XlsxRow.Empty());
        facilityRoomRows.Add(XlsxRow.Title("CÔNG SUẤT CHI TIẾT THEO CƠ SỞ & PHÒNG"));
        facilityRoomRows.Add(XlsxRow.Header("Cơ sở", "Phòng", "Hoạt động", "Chờ duyệt", "Đã hủy", "Sức chứa", "Đã đăng ký", "Lấp đầy (%)"));
        foreach (var fr in r.ByFacilityRoom)
        {
            facilityRoomRows.Add(XlsxRow.Data(
                Cell.Text(fr.FacilityName),
                Cell.Text(fr.Room),
                Cell.Int(fr.ActiveClasses),
                Cell.Int(fr.PendingClasses),
                Cell.Int(fr.CancelledClasses),
                Cell.Int(fr.Capacity),
                Cell.Int(fr.CurrentEnrolled),
                Cell.Percent(fr.OccupancyPercent)));
        }

        var peakRows = new List<XlsxRow>
        {
            XlsxRow.Title("PHÂN BỐ CÔNG SUẤT THEO KHUNG GIỜ (UTC+7)"),
            XlsxRow.Header("Khung giờ", "Số lớp hoạt động", "Sức chứa", "Đã đăng ký", "Tỷ lệ lấp đầy (%)", "Cao điểm")
        };
        foreach (var ph in r.PeakHours)
        {
            peakRows.Add(XlsxRow.Data(
                Cell.Text(ph.TimeSlotLabel),
                Cell.Int(ph.ActiveClasses),
                Cell.Int(ph.Capacity),
                Cell.Int(ph.CurrentEnrolled),
                Cell.Percent(ph.OccupancyPercent),
                Cell.Text(ph.IsPeak ? "Cao điểm" : string.Empty)));
        }

        var classRows = new List<XlsxRow>
        {
            XlsxRow.Title("CHI TIẾT TỶ LỆ LẤP ĐẦY TỪNG LỚP HỌC"),
            XlsxRow.Header("Tên lớp", "Bộ môn", "Cơ sở", "Phòng", "HLV", "Lịch học (UTC+7)", "Trạng thái", "Sức chứa", "Đã đăng ký", "Còn trống", "Lấp đầy (%)")
        };
        foreach (var c in r.ClassFillRates)
        {
            classRows.Add(XlsxRow.Data(
                Cell.Text(c.ClassName),
                Cell.Text(c.SportName),
                Cell.Text(c.FacilityName),
                Cell.Text(c.Room ?? "-"),
                Cell.Text(c.CoachName ?? "-"),
                Cell.Text(c.ScheduleTimeLocal.ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture)),
                Cell.Text(FormatLifecycleLabel(c.LifecycleStatus)),
                Cell.Int(c.Capacity),
                Cell.Int(c.CurrentEnrolled),
                Cell.Int(c.AvailableSpots),
                Cell.Percent(c.FillRatePercent)));
        }

        return XlsxWorkbookBuilder.Build([
            new XlsxSheet("Tong quan", summaryRows, [42, 24]),
            new XlsxSheet("Theo bo mon", sportRows, [30, 18, 16, 16, 18]),
            new XlsxSheet("Co so va Phong", facilityRoomRows, [28, 22, 14, 14, 14, 14, 14, 16]),
            new XlsxSheet("Gio cao diem", peakRows, [20, 18, 16, 16, 18, 14]),
            new XlsxSheet("Ty le lap day lop", classRows, [28, 18, 22, 16, 22, 18, 16, 12, 14, 12, 14])
        ]);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PDF (.pdf) GENERATION (Valid PDF 1.4, Multi-Page, No Native Dependencies)
    // ═══════════════════════════════════════════════════════════════════════

    private static byte[] BuildPdf(ClassReportSummary r)
    {
        var generatedLocal = CenterTime.ToLocal(r.GeneratedAtUtc).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);
        var doc = new SimplePdfBuilder(
            "SMARTGYM - BAO CAO HIEU SUAT LOP HOC & CONG SUAT",
            $"Ky bao cao: {r.FromDate:dd/MM/yyyy} - {r.ToDate:dd/MM/yyyy} | Xuat luc (UTC+7): {generatedLocal}");

        doc.AddSectionTitle("1. TONG QUAN CONG SUAT & TRANG THAI LOP HOC");
        doc.AddTable(
            ["Chi tieu", "Gia tri"],
            [360, 155],
            [false, true],
            [
                ["Tong so lop trong ky", FormatInt(r.TotalClasses)],
                ["Lop dang hoat dong (Da duyet)", FormatInt(r.ActiveClasses)],
                ["De xuat cho duyet", FormatInt(r.PendingClasses)],
                ["De xuat bi tu choi", FormatInt(r.RejectedClasses)],
                ["Lop da huy", FormatInt(r.CancelledClasses)],
                ["Tong suc chua (lop da duyet)", FormatInt(r.Capacity)],
                ["Tong luot da dang ky (lop da duyet)", FormatInt(r.CurrentEnrolled)],
                ["Ty le lap day tong the", $"{r.OccupancyPercent:0.00}%"],
                ["Ty le lap day trung binh / lop", $"{r.AverageClassFillRatePercent:0.00}%"],
                ["Ty le huy lop", $"{r.CancellationRatePercent:0.00}%"],
                ["Khung gio cao diem (UTC+7)", r.PeakHour is { } pk ? $"{pk.TimeSlotLabel} ({pk.OccupancyPercent:0.00}%)" : "Chua co du lieu"]
            ]);

        doc.AddSectionTitle("2. CONG SUAT THEO BO MON");
        if (r.BySport.Count == 0)
        {
            doc.AddParagraph("Chua co lop hoat dong nao theo bo mon trong ky.");
        }
        else
        {
            doc.AddTable(
                ["Bo mon", "So lop", "Suc chua", "Da dang ky", "Lap day"],
                [215, 70, 75, 80, 75],
                [false, true, true, true, true],
                r.BySport.Select(s => new[]
                {
                    s.Name,
                    FormatInt(s.ActiveClasses),
                    FormatInt(s.Capacity),
                    FormatInt(s.CurrentEnrolled),
                    $"{s.OccupancyPercent:0.00}%"
                }).ToList());
        }

        doc.AddSectionTitle("3. CONG SUAT THEO CO SO & PHONG");
        if (r.ByFacilityRoom.Count == 0)
        {
            doc.AddParagraph("Chua co du lieu co so / phong trong ky.");
        }
        else
        {
            doc.AddTable(
                ["Co so", "Phong", "Hoat dong", "Huy/Cho", "Suc chua", "Dang ky", "Lap day"],
                [135, 95, 55, 55, 55, 60, 60],
                [false, false, true, true, true, true, true],
                r.ByFacilityRoom.Select(fr => new[]
                {
                    fr.FacilityName,
                    fr.Room,
                    FormatInt(fr.ActiveClasses),
                    $"{fr.CancelledClasses}/{fr.PendingClasses}",
                    FormatInt(fr.Capacity),
                    FormatInt(fr.CurrentEnrolled),
                    $"{fr.OccupancyPercent:0.00}%"
                }).ToList());
        }

        doc.AddSectionTitle("4. KHUNG GIO CAO DIEM (UTC+7)");
        if (r.PeakHours.Count == 0)
        {
            doc.AddParagraph("Chua co lop hoat dong nao de thong ke khung gio.");
        }
        else
        {
            doc.AddTable(
                ["Khung gio", "So lop", "Suc chua", "Da dang ky", "Lap day", "Ghi chu"],
                [115, 70, 75, 80, 75, 100],
                [false, true, true, true, true, false],
                r.PeakHours.Select(p => new[]
                {
                    p.TimeSlotLabel,
                    FormatInt(p.ActiveClasses),
                    FormatInt(p.Capacity),
                    FormatInt(p.CurrentEnrolled),
                    $"{p.OccupancyPercent:0.00}%",
                    p.IsPeak ? "Cao diem" : "-"
                }).ToList());
        }

        doc.AddSectionTitle("5. TY LE LAP DAY TUNG LOP HOC");
        if (r.ClassFillRates.Count == 0)
        {
            doc.AddParagraph("Khong co lop hoc nao trong khoang thoi gian da chon.");
        }
        else
        {
            doc.AddTable(
                ["Lop hoc", "Bo mon", "Co so / Phong", "Lich (UTC+7)", "Trang thai", "Si so", "Lap day"],
                [120, 70, 95, 80, 60, 45, 45],
                [false, false, false, false, false, true, true],
                r.ClassFillRates.Select(c => new[]
                {
                    c.ClassName,
                    c.SportName,
                    string.IsNullOrWhiteSpace(c.Room) ? c.FacilityName : $"{c.FacilityName} - {c.Room}",
                    c.ScheduleTimeLocal.ToString("dd/MM HH:mm", CultureInfo.InvariantCulture),
                    FormatLifecycleLabel(c.LifecycleStatus),
                    $"{c.CurrentEnrolled}/{c.Capacity}",
                    $"{c.FillRatePercent:0.00}%"
                }).ToList());
        }

        return doc.ToPdfBytes();
    }

    private static string FormatInt(int value) =>
        value.ToString("N0", CultureInfo.InvariantCulture);

    private static string FormatLifecycleLabel(string lifecycleStatus) => lifecycleStatus switch
    {
        ClassLifecycleStatuses.Active => "Hoat dong",
        ClassLifecycleStatuses.Pending => "Cho duyet",
        ClassLifecycleStatuses.Rejected => "Tu choi",
        _ => "Da huy"
    };

    // ═══════════════════════════════════════════════════════════════════════
    // INTERNAL XLSX BUILDER
    // ═══════════════════════════════════════════════════════════════════════

    private enum CellKind { Text, Integer, Percent }

    private readonly record struct Cell(CellKind Kind, string? TextValue, decimal NumericValue)
    {
        public static Cell Text(string value) => new(CellKind.Text, value, 0m);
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
                new(ContentTypesNs + "Override", new XAttribute("PartName", "/xl/styles.xml"), new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"))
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
            // 4 = Integer #,##0 (thin border)
            // 5 = Percent 0.00"%" (thin border)
            return new XDocument(
                new XDeclaration("1.0", "UTF-8", "yes"),
                new XElement(
                    MainNs + "styleSheet",
                    new XElement(
                        MainNs + "numFmts",
                        new XAttribute("count", 2),
                        new XElement(MainNs + "numFmt", new XAttribute("numFmtId", 164), new XAttribute("formatCode", "#,##0")),
                        new XElement(MainNs + "numFmt", new XAttribute("numFmtId", 165), new XAttribute("formatCode", "0.00\"%\""))),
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
                        MainNs + "cellStyleXfs",
                        new XAttribute("count", 1),
                        new XElement(MainNs + "xf",
                            new XAttribute("numFmtId", 0),
                            new XAttribute("fontId", 0),
                            new XAttribute("fillId", 0),
                            new XAttribute("borderId", 0))),
                    new XElement(
                        MainNs + "cellXfs",
                        new XAttribute("count", 6),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 0), new XAttribute("xfId", 0)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 1), new XAttribute("fillId", 0), new XAttribute("borderId", 0), new XAttribute("xfId", 0), new XAttribute("applyFont", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 2), new XAttribute("fillId", 2), new XAttribute("borderId", 1), new XAttribute("xfId", 0), new XAttribute("applyFont", 1), new XAttribute("applyFill", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 0), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("xfId", 0), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 164), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("xfId", 0), new XAttribute("applyNumberFormat", 1), new XAttribute("applyBorder", 1)),
                        new XElement(MainNs + "xf", new XAttribute("numFmtId", 165), new XAttribute("fontId", 0), new XAttribute("fillId", 0), new XAttribute("borderId", 1), new XAttribute("xfId", 0), new XAttribute("applyNumberFormat", 1), new XAttribute("applyBorder", 1)))));
        }

        private static XDocument BuildWorksheet(XlsxSheet sheet)
        {
            var colsElement = new XElement(
                MainNs + "cols",
                sheet.ColumnWidths.Select((w, i) => new XElement(
                    MainNs + "col",
                    new XAttribute("min", i + 1),
                    new XAttribute("max", i + 1),
                    new XAttribute("width", w.ToString(CultureInfo.InvariantCulture)),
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
                            CellKind.Integer => 4,
                            CellKind.Percent => 5,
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
                    DrawClippedCell(x, rowBottom + 5f, colWidths[c], val, bold: false, size: 8.4f, rightAlign[c]);
                    x += colWidths[c];
                }

                DrawLine(MarginX, rowBottom, MarginX + tableWidth, rowBottom, 0.4f, "0.88 0.91 0.94 RG");
                _y = rowBottom;
            }

            _y -= 10f;
        }

        public byte[] ToPdfBytes()
        {
            var totalPages = _pages.Count;
            for (var i = 0; i < totalPages; i++)
            {
                var p = _pages[i];
                p.AppendLine("0.45 0.50 0.56 rg");
                var footer = ToAsciiSafe($"SmartGym SCMS  |  Trang {i + 1} / {totalPages}");
                p.AppendLine(FormattableString.Invariant(
                    $"BT /F1 8 Tf {MarginX:0.##} 28 Td ({EscapePdfString(footer)}) Tj ET"));
            }

            var totalObjects = 4 + (totalPages * 2);
            var offsets = new long[totalObjects + 1];

            using var ms = new MemoryStream();
            WriteAscii(ms, "%PDF-1.4\n");
            ms.Write([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]);

            offsets[1] = ms.Position;
            WriteAscii(ms, "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

            var kids = string.Join(" ", Enumerable.Range(0, totalPages).Select(i => $"{5 + (i * 2)} 0 R"));
            offsets[2] = ms.Position;
            WriteAscii(ms, $"2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {totalPages} >>\nendobj\n");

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
                    $"{pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PageWidth:0} {PageHeight:0}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {contentObjId} 0 R >>\nendobj\n");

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
            DrawText(MarginX + 14f, _y - 22f, title, bold: true, size: 13f);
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
                DrawClippedCell(x, bottom + 6f, colWidths[c], headers[c], bold: true, size: 8.4f, rightAlign[c]);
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
