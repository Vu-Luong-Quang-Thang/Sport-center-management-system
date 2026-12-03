# Flow 1b – Membership Management (Quản lý gói thành viên)

![Membership Management Diagram](<Flow 1b_Membership Management.png>)

Sơ đồ hoạt động (UML Activity Diagram dạng swimlane) mô tả quy trình **hội viên đăng ký gói tập** trên hệ thống **SmartGym**: từ lúc mở trang gói tập, chọn gói, hệ thống kiểm tra điều kiện, cho đến khi tạo subscription và thông báo kết quả.

## 1. Tác nhân (Swimlane)

| Lane | Vai trò |
|------|---------|
| **Member** | Mở trang gói tập, xem và chọn gói, nhận kết quả đăng ký. |
| **SmartGym System** | Nhận yêu cầu, truy xuất gói, kiểm tra tính hợp lệ, tạo subscription và gửi thông báo. |

## 2. Giải thích luồng xử lý

### 2.1. Xem danh sách gói tập
1. Member **mở trang Membership** (`Open Membership Page`).
2. Hệ thống **nhận yêu cầu** (`Receive Membership Page Request`).
3. Hệ thống **truy xuất các gói đang có** (`Retrieve Available Packages`).
4. Hệ thống **hiển thị danh sách gói** (`Display Available Packages`).
5. Member **xem danh sách gói** (`View Available Packages`).

### 2.2. Chọn gói và kiểm tra điều kiện
6. Member **chọn một gói** (`Select Membership Package`).
7. Hệ thống **nhận lựa chọn** (`Receive Package Selection`) và **kiểm tra gói đã chọn** (`Validate Selected Package`).
8. **Decision `Package Active / On Sale?`** – gói còn hoạt động / đang bán không?
   - **No:** hiển thị lỗi gói không hoạt động (`Display Package Inactive Error`), luồng quay về bước chọn gói.
   - **Yes:** chuyển sang kiểm tra tài khoản.
9. Hệ thống **kiểm tra trạng thái tài khoản** (`Check Member Account Status`).
10. **Decision `Member Account Active?`** – tài khoản hội viên còn hoạt động không?
    - **No:** hiển thị thông báo tài khoản bị khóa (`Display Account Locked Notice`), luồng quay về bước chọn gói.
    - **Yes:** tiếp tục tạo subscription.

### 2.3. Tạo subscription và thông báo
11. Hệ thống **tạo subscription** (`Create Membership Subscription`).
12. Hệ thống **sinh bản ghi subscription** (`Generate Subscription Record`).
13. Hệ thống **thông báo kết quả** (`Notify Subscription Result`).
14. Member **xem xác nhận đăng ký** (`View Subscription Confirmation`) và kết thúc luồng.

## 3. Các điểm rẽ nhánh và vòng lặp

| Điểm quyết định | Điều kiện | Kết quả |
|-----------------|-----------|---------|
| `Package Active / On Sale?` | No | Hiển thị lỗi gói không hoạt động, quay lại chọn gói |
| `Package Active / On Sale?` | Yes | Kiểm tra trạng thái tài khoản |
| `Member Account Active?` | No | Hiển thị thông báo tài khoản bị khóa, quay lại chọn gói |
| `Member Account Active?` | Yes | Tạo subscription |

Hai nhánh lỗi cùng đổ vào một **merge node** (hình thoi không có chữ) ở lane Member. Từ đó mũi tên đi lên `Select Membership Package`, để hội viên có thể chọn gói khác mà không phải mở lại trang.

## 4. Ký hiệu sử dụng

| Ký hiệu | Ý nghĩa |
|---------|---------|
| Chấm đen đặc | Điểm bắt đầu (Initial node) |
| Hình chữ nhật bo tròn | Hành động (Action) |
| Hình thoi có chữ | Điểm quyết định (Decision) |
| Hình thoi không chữ | Điểm gộp luồng (Merge) |
| Vòng tròn có chấm đen | Điểm kết thúc (Activity final) |
