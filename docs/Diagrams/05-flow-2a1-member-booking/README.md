# 05 - Flow 2a_1: Class Booking – Member Self-Booking (Học viên tự đặt lớp)

## 1. Mục tiêu
Mô tả luồng nghiệp vụ **Member (Học viên)** tự xem lịch lớp học và đăng ký tham gia buổi học trên hệ thống **Sport Center Management System** (thuộc **Flow 2 – Class Booking & Schedule Management**), bao gồm kiểm tra gói thành viên còn hiệu lực cho bộ môn, kiểm tra trùng lịch cá nhân, giữ chỗ hoặc đưa vào danh sách chờ (**Waitlist**) trong giao dịch an toàn chống trùng lặp.

---

## 2. Đối tượng tham gia (Swimlanes)

| Swimlane | Vai trò trong luồng |
|---|---|
| **Member** | Duyệt danh sách lớp mở đăng ký, chọn buổi học, chọn lại lớp khác khi gặp lỗi điều kiện và xem lịch đặt lớp/danh sách chờ cá nhân sau khi hoàn tất. |
| **SmartGym System** | Khóa đồng bộ bản ghi hội viên & lớp học (tránh overbooking), kiểm tra trạng thái lớp & gói tập hợp lệ, kiểm tra trùng khung giờ, ghi nhận đặt chỗ (`Confirmed`) hoặc danh sách chờ (`Waiting`) và đồng bộ lịch. |
| **Center Manager** | Theo dõi sĩ số đã đăng ký, danh sách học viên (`Roster`) và danh sách chờ (`Waitlist`) được cập nhật tự động trên màn hình quản lý lịch lớp. |

---

## 3. Luồng xử lý chính & Các nhánh ngoại lệ

1. **Chọn lớp học (Member):**
   * Học viên mở mục đặt lớp, xem lịch các buổi học đang mở (`Browse Classes & Select Session`) và gửi yêu cầu đặt chỗ.
2. **Tiếp nhận & Khóa giao dịch (SmartGym System):**
   * Hệ thống tiếp nhận yêu cầu (`Receive Booking Request`), thực hiện khóa giao dịch trên hội viên (`pg_advisory_xact_lock`) và khóa dòng lớp học (`SELECT ... FOR UPDATE`) để chống ghi đè sĩ số khi nhiều người đặt cùng lúc.
3. **Kiểm tra trạng thái lớp & Gói thành viên (`Class Bookable & Valid Membership?`):**
   * Kiểm tra lớp đã được duyệt (`approved`), đang hoạt động (`status = TRUE`), chưa quá giờ bắt đầu (`schedule_time > now`) và hội viên có gói thành viên còn hạn phủ đúng bộ môn (`sport_id`).
   * **Nhánh lỗi (`No`):** Trả thông báo lỗi (`Show Invalid Package / Class Unavailable Error`) → hội viên chọn lớp khác (`Choose Another Class`).
4. **Kiểm tra trùng khung giờ (`Schedule Overlap?`):**
   * Kiểm tra khung giờ `[schedule_time, schedule_time + duration_minutes]` có trùng với lớp khác mà học viên đang giữ chỗ (`Pending` / `Confirmed`) hay không.
   * **Nhánh lỗi (`Yes`):** Hiển thị cảnh báo trùng lịch (`Show Schedule Conflict Alert`) → hội viên chọn lớp khác (`Choose Another Class`).
5. **Kiểm tra chỗ trống (`Slot Available?`):**
   * **Còn chỗ (`Yes`):** Tạo/cập nhật bản ghi `class_bookings` với trạng thái **`Confirmed`** và tăng sĩ số `classes.current_enrolled + 1` (`Create Booking (Confirmed) & Increment Enrolled Count`).
   * **Hết chỗ (`No (Full)`):** Đưa học viên vào danh sách chờ với trạng thái **`Waiting`** (`Add to Waitlist (Status = Waiting)`); khi có học viên khác hủy chỗ, hệ thống sẽ tự động đôn người đầu hàng chờ hợp lệ lên `Confirmed`.
6. **Xác nhận & Đồng bộ song song (SmartGym System → Member & Center Manager):**
   * Commit giao dịch (`Commit Transaction & Sync Class & Member Schedule`), đồng thời cập nhật lịch cá nhân của **Member** (`View Confirmed / Waitlist on Personal Schedule`) và cập nhật danh sách lớp/chờ phía **Center Manager** (`Update Class Roster & Waitlist in Manager Schedule`).

---

## 4. Sơ đồ Flow 2a_1 (Member Self-Booking)

![Flow 2a_1 - Member Self-Booking](./flow-2a1-member-booking.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./flow-2a1-member-booking.drawio.png`](./flow-2a1-member-booking.drawio.png)
* **Bảng DB liên quan:** `classes`, `class_bookings`, `subscriptions`, `subscription_sports`, `package_sports`, `sports`
* **API liên quan (Flow 2):** `POST /api/classes/{classId}/book`, `POST /api/classes/{classId}/cancel-booking`, `GET /api/schedule/member`
