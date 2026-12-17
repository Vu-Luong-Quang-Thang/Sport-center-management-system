# 06 - Flow 2a_2: Class Booking – Receptionist Assisted Booking (Lễ tân đặt lớp hộ học viên)

## 1. Mục tiêu
Mô tả luồng nghiệp vụ **Receptionist (Lễ tân)** tiếp nhận yêu cầu tại quầy, tra cứu tài khoản học viên và đăng ký buổi học hộ trong hệ thống **Sport Center Management System** (thuộc **Flow 2 – Class Booking & Schedule Management**), đảm bảo phân quyền quầy lễ tân (`FrontDeskOrManager`) và áp dụng đầy đủ ràng buộc gói tập, chống trùng lịch, khóa giao dịch chống quá sĩ số và danh sách chờ (**Waitlist**).

---

## 2. Đối tượng tham gia (Swimlanes)

| Swimlane | Vai trò trong luồng |
|---|---|
| **Receptionist** | Tiếp nhận yêu cầu đặt lớp tại quầy, tra cứu & chọn tài khoản học viên, chọn buổi học & gói áp dụng hộ, thông báo chọn lại lớp hoặc gợi ý gia hạn gói khi gặp lỗi và xác nhận kết quả trực tiếp tại quầy. |
| **SmartGym System** | Kiểm tra quyền quầy lễ tân (`FrontDeskOrManager`), khóa giao dịch trên hội viên & lớp học, kiểm tra lớp còn mở & gói thành viên hợp lệ, kiểm tra trùng lịch học viên, tạo booking (`Confirmed`) hoặc đưa vào hàng chờ (`Waiting`) và đồng bộ dữ liệu. |
| **Center Manager** | Xem sĩ số, danh sách học viên (`Roster`) và danh sách chờ (`Waitlist`) được cập nhật theo thời gian thực trên lịch quản lý. |

---

## 3. Luồng xử lý chính & Các nhánh ngoại lệ

1. **Tiếp nhận yêu cầu & Tra cứu học viên tại quầy (Receptionist):**
   * Lễ tân tiếp nhận yêu cầu đặt lớp trực tiếp hoặc qua điện thoại (`Receive Booking Request at Front Desk`).
   * Lễ tân tìm kiếm và chọn đúng tài khoản học viên (`Search & Select Member Account`).
   * Lễ tân chọn buổi học và gói thành viên áp dụng hộ học viên (`Select Class Session & Member Package`).
2. **Xác thực quyền quầy & Khóa giao dịch (SmartGym System):**
   * Hệ thống xác thực quyền lễ tân/quản lý (`Authorize Front-Desk Role & Lock Member & Class`), áp dụng khóa đồng bộ cho hội viên & lớp học để tránh xung đột khi nhiều quầy hoặc học viên thao tác đồng thời.
3. **Kiểm tra trạng thái lớp & Gói của học viên (`Class Bookable & Member Package Valid?`):**
   * Kiểm tra lớp đã được duyệt (`approved`), còn hoạt động (`status = TRUE`), chưa tới giờ học và học viên có gói thành viên còn hiệu lực bao gồm bộ môn của lớp.
   * **Nhánh lỗi (`No`):** Trả lỗi (`Show Invalid Package / Class Unavailable Error`) → lễ tân thông báo học viên chọn lớp khác hoặc gợi ý gia hạn gói ngay tại quầy (`Notify Member & Reselect Class / Suggest Package Renewal`), rồi quay lại bước chọn lớp & gói mà không phải tìm lại tài khoản học viên.
4. **Kiểm tra trùng lịch của học viên (`Member Schedule Overlap?`):**
   * Kiểm tra buổi học mới có bị trùng khung giờ với các lớp học viên đang giữ chỗ (`Pending` / `Confirmed`) hay không.
   * **Nhánh lỗi (`Yes`):** Hiển thị cảnh báo (`Show Schedule Conflict Alert`) → lễ tân trao đổi lại với học viên để chọn khung giờ khác (`Notify Member & Reselect Class / Suggest Package Renewal`).
5. **Kiểm tra chỗ trống (`Slot Available?`):**
   * **Còn chỗ (`Yes`):** Tạo/cập nhật bản ghi `class_bookings` với trạng thái **`Confirmed`** và tăng `classes.current_enrolled + 1` (`Create Booking (Confirmed) & Increment Enrolled Count`).
   * **Hết chỗ (`No (Full)`):** Đưa học viên vào danh sách chờ với trạng thái **`Waiting`** (`Add Member to Waitlist (Status = Waiting)`).
6. **Xác nhận tại quầy & Đồng bộ song song (SmartGym System → Receptionist & Center Manager):**
   * Commit giao dịch (`Commit Transaction & Sync Member & Class Schedules`), hiển thị kết quả để **Receptionist** xác nhận trực tiếp với học viên tại quầy (`Display Confirmation & Inform Member at Desk`), đồng thời cập nhật danh sách lớp phía **Center Manager** (`Update Class Roster & Waitlist in Manager Schedule`).

---

## 4. Sơ đồ Flow 2a_2 (Receptionist Assisted Booking)

![Flow 2a_2 - Receptionist Assisted Booking](./flow-2a2-receptionist-booking.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./flow-2a2-receptionist-booking.drawio.png`](./flow-2a2-receptionist-booking.drawio.png)
* **Bảng DB liên quan:** `users`, `classes`, `class_bookings`, `subscriptions`, `subscription_sports`, `package_sports`, `sports`
* **API liên quan (Flow 2):** `POST /api/classes/{classId}/book-for-member`, `POST /api/classes/{classId}/cancel-for-member`, `GET /api/schedule/manager`
