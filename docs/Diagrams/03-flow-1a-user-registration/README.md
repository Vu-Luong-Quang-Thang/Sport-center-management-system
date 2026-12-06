# 03 - Flow 1a: User Registration (Luồng Đăng ký Tài khoản)

## 1. Mục tiêu
Mô tả luồng nghiệp vụ đăng ký tài khoản **Member (Học viên / Thành viên)** mới trong hệ thống **Sport Center Management System** (thuộc **Flow 1 – User & Membership Management**), bao gồm kiểm tra hợp lệ dữ liệu đầu vào, kiểm tra trùng lặp email/số điện thoại và tạo tài khoản mới an toàn.

---

## 2. Đối tượng tham gia (Swimlanes)

| Swimlane | Vai trò trong luồng |
|---|---|
| **Member** | Mở trang đăng ký, nhập thông tin cá nhân, gửi biểu mẫu và xem kết quả đăng ký. |
| **SmartGym System** | Tiếp nhận yêu cầu, kiểm tra hợp lệ dữ liệu (validation), kiểm tra trùng Email/SĐT trong DB, khởi tạo tài khoản với vai trò mặc định `Member` và trả thông báo kết quả. |

---

## 3. Luồng xử lý chính & Các nhánh ngoại lệ

1. **Khởi tạo đăng ký (Member):**
   * Người dùng mở trang đăng ký (`Open Registration Page`), nhập thông tin đăng ký (`Enter Registration Details`: Họ tên, Email, Số điện thoại, Mật khẩu...) và gửi biểu mẫu (`Submit Registration Form`).
2. **Kiểm tra dữ liệu đầu vào (SmartGym System):**
   * Hệ thống tiếp nhận yêu cầu (`Receive Registration Request`) và kiểm tra định dạng/ràng buộc (`Validate Registration Details`).
   * **Nhánh lỗi (`Registration Information Valid? = No`):** Hiển thị lỗi nhập liệu (`Display Registration Validation Error`) để người dùng chỉnh sửa.
3. **Kiểm tra trùng lặp tài khoản (SmartGym System):**
   * Nếu dữ liệu hợp lệ (`Yes`), hệ thống kiểm tra Email và Số điện thoại đã tồn tại chưa (`Check Email and Phone Number Availability`).
   * **Nhánh lỗi (`Account Available? = No`):** Hiển thị lỗi tài khoản đã tồn tại (`Display Duplicate Account Error`).
4. **Tạo tài khoản & Thông báo (SmartGym System → Member):**
   * Nếu chưa tồn tại (`Yes`), hệ thống mã hóa mật khẩu (`BCrypt`), lưu tài khoản mới với vai trò mặc định `Member` (`Create Member Account`) và gửi thông báo thành công (`Notify Registration Success`).
   * Người dùng xem kết quả đăng ký (`View Registration Result`) và có thể đăng nhập vào hệ thống.

---

## 4. Sơ đồ Flow 1a (User Registration)

![Flow 1a - User Registration](./flow-1a-user-registration.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./flow-1a-user-registration.drawio.png`](./flow-1a-user-registration.drawio.png)
* **Bảng DB liên quan:** `roles`, `users`
* **API liên quan (Flow 1):** `POST /api/auth/register`

