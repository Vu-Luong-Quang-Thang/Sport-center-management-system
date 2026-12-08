# Flow 3a – Payment & Service Activation (Thanh toán & kích hoạt dịch vụ)

## 1. Mục tiêu

- Mô tả quy trình **hội viên mua hoặc gia hạn gói tập và thanh toán tại quầy lễ tân**: hệ thống tạo hóa đơn ở trạng thái chờ thanh toán, lễ tân thu tiền và xác nhận, hệ thống kích hoạt gói tập rồi xuất hóa đơn PDF cho hội viên.
- Phạm vi Flow 1–3: chỉ thanh toán **tại quầy bằng tiền mặt hoặc chuyển khoản (Cash / Bank Transfer)**, không tích hợp cổng thanh toán online.

## 2. Đối tượng tham gia (Actors / Swimlanes)

| Lane | Vai trò |
|------|---------|
| **Member** | Hội viên: chọn gói, gửi yêu cầu, đến quầy thanh toán, nhận hóa đơn và sử dụng dịch vụ. |
| **Receptionist** | Lễ tân: tìm hóa đơn chờ thanh toán, thu tiền, xác nhận đã nhận tiền, in hóa đơn đưa cho hội viên. |
| **SmartGym System** | Hệ thống: tạo đơn và hóa đơn, xử lý giao dịch hoàn tất thanh toán, kích hoạt gói, tạo hóa đơn PDF. |
| **PostgreSQL (Supabase)** | Cơ sở dữ liệu: lưu và cập nhật `subscriptions`, `invoices`, `audit_logs`. |

## 3. Luồng xử lý chính / Trạng thái & Ràng buộc

### 3.1. Tạo đơn và hóa đơn (trạng thái chờ thanh toán)
1. Member **chọn gói tập hoặc gia hạn** (`Choose Gym Package / Renewal`) và **gửi yêu cầu đặt hàng** (`Submit Order Request`).
2. Hệ thống **tạo đơn và hóa đơn** với `payment_status = 'pending'` (`Create Order & Invoice`).
3. Cơ sở dữ liệu **INSERT** một bản ghi vào `subscriptions` và một bản ghi vào `invoices`, cả hai đều có `payment_status = 'pending'`.

### 3.2. Thanh toán tại quầy
4. Member **đến quầy lễ tân** và cung cấp mã đơn hoặc số điện thoại (`Visit Reception Desk & Provide Order ID / Phone`).
5. Receptionist **tìm hóa đơn đang chờ thanh toán** (`Find Pending Invoice`).
6. Receptionist **thu tiền** bằng tiền mặt hoặc chuyển khoản (`Collect Payment (Cash / Bank Transfer)`).
7. Receptionist **xác nhận đã nhận tiền** (`Confirm Payment Received`).

### 3.3. Hoàn tất thanh toán và kích hoạt gói
8. Hệ thống chạy **một giao dịch nguyên tử (Atomic Transaction)** để hoàn tất thanh toán và kích hoạt gói (`Complete Payment & Activate Package`). Các thao tác sau cùng thành công hoặc cùng thất bại:
   - `UPDATE invoices`: `payment_status = 'paid'`, `paid_at`.
   - `UPDATE subscriptions`: `payment_status = 'paid'`, `start_date`, `end_date`, `paid_at`.
   - `INSERT audit_logs`: ghi lại thao tác để đối soát.

### 3.4. Xuất hóa đơn và sử dụng dịch vụ
9. Hệ thống **tạo hóa đơn PDF** (`Generate Invoice PDF`).
10. Receptionist **in hóa đơn và đưa cho hội viên** (`Print Invoice & Hand to Member`).
11. Member **nhận thông báo, xem hóa đơn PDF và bắt đầu sử dụng dịch vụ phòng tập** (`Receive Notice, View Invoice PDF & Use Gym Services`), luồng kết thúc.

### 3.5. Ràng buộc quan trọng
- **Chưa xác nhận tiền thì chưa kích hoạt:** hóa đơn và gói tập giữ `payment_status = 'pending'` cho đến khi Receptionist xác nhận đã nhận tiền.
- **Giao dịch nguyên tử:** việc cập nhật `invoices`, `subscriptions` và ghi `audit_logs` nằm trong cùng một transaction, tránh trường hợp hóa đơn đã trả nhưng gói chưa được kích hoạt.
- **Bảng `subscriptions` không có cột `status`:** trạng thái thanh toán của cả `invoices` và `subscriptions` đều dùng cột `payment_status` (`'pending'` → `'paid'`).

## 4. Hình ảnh sơ đồ

![Diagram](<Flow 3a_ Payment Diagram.png>)
