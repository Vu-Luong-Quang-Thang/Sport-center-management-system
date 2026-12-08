# SD-04 – Class Session (Vòng đời buổi lớp)

## 1. Mục tiêu

Mô tả **các trạng thái của một buổi lớp** từ lúc được tạo đến khi kết thúc hoặc bị hủy, và **điều kiện chuyển** giữa các trạng thái.

## 2. Các trạng thái

| Trạng thái | Ý nghĩa |
|---|---|
| **Open for Booking** | Lớp đang mở, còn chỗ để hội viên đặt |
| **Full** | Lớp đã đủ người (`current_enrolled >= capacity`) |
| **In Progress** | Buổi lớp đang diễn ra |
| **Completed** | Buổi lớp đã kết thúc |
| **Cancelled** | Buổi lớp bị hủy |

## 3. Chuyển trạng thái

| Từ | Đến | Sự kiện / Điều kiện |
|---|---|---|
| (Bắt đầu) | Open for Booking | Create Class: tạo lớp mới |
| Open for Booking | Full | Booking Accepted, khi `current_enrolled >= capacity` |
| Full | Open for Booking | Booking Cancelled, khi `current_enrolled < capacity` (có chỗ trống lại) |
| Open for Booking | In Progress | Session Start, khi `now >= schedule_time` |
| Full | In Progress | Session Start, khi `now >= schedule_time` |
| Open for Booking | Cancelled | Cancel Session |
| Full | Cancelled | Cancel Session |
| In Progress | Completed | Session End, khi `now >= schedule_time + duration` |
| Completed | (Kết thúc) | Kết thúc vòng đời |
| Cancelled | (Kết thúc) | Kết thúc vòng đời |

**Lưu ý:** buổi lớp đã vào **In Progress** thì không thể hủy nữa.

## 4. Ghi chú: duyệt đề xuất lớp (Flow 2)

Trước khi lớp xuất hiện ở trạng thái **Open for Booking**, đề xuất lớp phải được duyệt:

`PendingApproval` → `Approved` hoặc `Rejected`

- **Approved:** lớp được tạo và bắt đầu vòng đời ở sơ đồ này.
- **Rejected:** lớp không được tạo, không đi vào vòng đời này.

Phần duyệt này thuộc Flow 2 nên không vẽ trong sơ đồ SD-04.

## 5. Sơ đồ

![Diagram](<SD-04 - Class Session.png>)
