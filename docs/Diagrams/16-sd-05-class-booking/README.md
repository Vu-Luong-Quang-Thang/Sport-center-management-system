# 16 - SD-05: Class Booking (Sơ đồ Trạng thái Đăng ký Lớp học)

## 1. Mục tiêu
Mô tả vòng đời và các bước chuyển đổi trạng thái của một **Lượt đặt lớp (`class_bookings`)** trong hệ thống **Sport Center Management System** (thuộc **Flow 2 – Class Booking & Schedule Management**), bao gồm đặt chỗ trực tiếp, vào danh sách chờ (**Waitlist**), tự động đôn chỗ (**Auto-Promote**), hủy chỗ/đặt lại và trường hợp trung tâm hủy buổi học.

*(Bản phạm vi tập trung Flow 1–3 bám sát 100% enum `BookingStatus` trong Backend; các trạng thái điểm danh buổi học thuộc Flow 4 dự phòng như `Attended` / `No Show` không nằm trong sơ đồ này.)*

---

## 2. Các trạng thái chính (States)

| Trạng thái | Ý nghĩa | Tác động tới sĩ số lớp (`current_enrolled`) |
|---|---|---|
| **Confirmed** | Học viên đã đặt chỗ thành công (hoặc được hệ thống tự động đôn từ hàng chờ lên khi có chỗ trống). | **Chiếm 1 chỗ** (`current_enrolled + 1`, `OccupiesSeat = true`). |
| **Waiting** | Lớp đã đủ sĩ số tại thời điểm đặt, học viên được xếp vào hàng chờ theo thứ tự FIFO (`created_at`, `id`). | **Không chiếm chỗ** cho đến khi được `Auto-Promote` sang `Confirmed`. |
| **Cancelled** | Học viên tự hủy hoặc lễ tân hủy hộ trước thời điểm buổi học bắt đầu (`now < schedule_time`). | Nếu hủy từ `Confirmed`, hệ thống giải phóng 1 chỗ (`current_enrolled - 1`) và tự kiểm tra đôn người đầu hàng chờ hợp lệ. |
| **ClassCancelled** | Buổi học bị `Center Manager` hủy lịch; toàn bộ lượt đặt ở trạng thái `Confirmed` / `Waiting` của lớp tự động chuyển sang trạng thái này. | Kết thúc vòng đời lượt đặt lớp (không thể đặt lại buổi học đã hủy). |

---

## 3. Bảng chuyển đổi trạng thái (State Transitions)

| Trạng thái đầu | Sự kiện / Điều kiện bảo vệ (Guard) | Trạng thái sau | Tác nhân thực hiện |
|---|---|---|---|
| `Start` | `Submit Booking [Valid Package & No Overlap & Slot Available]` | **Confirmed** | Member / Receptionist / SmartGym System |
| `Start` | `Submit Booking [Valid Package & No Overlap & Class Full]` | **Waiting** | Member / Receptionist / SmartGym System |
| **Waiting** | `Auto-Promote [Seat Freed & Valid Package & No Overlap]` | **Confirmed** | SmartGym System *(tự động khi có học viên khác hủy)* |
| **Confirmed** | `Cancel Booking [now < schedule_time]` | **Cancelled** | Member / Receptionist *(giải phóng chỗ & gọi Auto-Promote)* |
| **Waiting** | `Cancel Waitlist [now < schedule_time]` | **Cancelled** | Member / Receptionist |
| **Cancelled** | `Rebook [Class Open & Slot Available]` *(nếu đầy sẽ vào `Waiting`)* | **Confirmed** | Member / Receptionist |
| **Confirmed** | `Manager Cancels Class` | **ClassCancelled** | Center Manager |
| **Waiting** | `Manager Cancels Class` | **ClassCancelled** | Center Manager |
| **Confirmed** | `Session Ended [now >= schedule_time + duration]` | `End` | SmartGym System |
| **Cancelled** | `End Booking` | `End` | SmartGym System |
| **ClassCancelled** | `End Booking` | `End` | SmartGym System |

---

## 4. Sơ đồ Trạng thái SD-05 (Class Booking)

![SD-05 - Class Booking](./sd-05-class-booking.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./sd-05-class-booking.drawio.png`](./sd-05-class-booking.drawio.png)
* **Bảng DB liên quan:** `class_bookings` (`id`, `user_id`, `class_id`, `subscription_id`, `status`, `created_at`, `cancelled_at`), `classes` (`capacity`, `current_enrolled`, `schedule_time`, `duration_minutes`, `status`, `approval_status`)
* **Mã nguồn liên quan:** `Backend/SmartGym.Domain/Bookings/BookingStatus.cs`, `Backend/SmartGym.Domain/Bookings/ClassBooking.cs`, `Backend/SmartGym.Infrastructure/Bookings/ClassBookingRepository.cs`
* **API liên quan (Flow 2):** `POST /api/classes/{classId}/book`, `POST /api/classes/{classId}/cancel-booking`, `POST /api/classes/{classId}/book-for-member`, `POST /api/classes/{classId}/cancel-for-member`
