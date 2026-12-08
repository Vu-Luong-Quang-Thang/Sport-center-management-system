# Flow 3b – Report Management (Reports & Analytics)

## 1. Mục tiêu

Mô tả luồng **Center Manager xem báo cáo và thống kê** của trung tâm (hội viên, đăng ký lớp, doanh thu) và **xuất báo cáo ra Excel / PDF**.

## 2. Đối tượng tham gia

| Đối tượng | Vai trò trong luồng |
|---|---|
| **Center Manager** | Mở dashboard, chọn loại báo cáo, đặt bộ lọc thời gian, xem số liệu và xuất file |
| **SmartGym System** | Kiểm tra quyền và tham số, tổng hợp dữ liệu, hiển thị báo cáo, tạo file xuất |
| **PostgreSQL (Supabase)** | Lưu và truy vấn dữ liệu báo cáo |

## 3. Luồng xử lý

### 3.1 Xem báo cáo

1. Center Manager mở **Reports & Analytics Dashboard**.
2. Chọn một tab báo cáo: **Members**, **Class Enrollment** hoặc **Revenue**.
3. Đặt bộ lọc **khoảng ngày / tháng**.
4. Hệ thống kiểm tra **vai trò Center Manager** và **tham số lọc**.
   - Không hợp lệ: trả về **403 Forbidden / lỗi bộ lọc**, luồng kết thúc.
   - Hợp lệ: chuyển sang bước truy vấn.
5. Hệ thống truy vấn các bảng `users`, `subscriptions`, `classes`, `class_bookings` và các **hóa đơn đã thanh toán** (`invoices.payment_status = 'paid'`).
6. Hệ thống tổng hợp **số hội viên, tình trạng đăng ký lớp và doanh thu theo thời gian**.
7. Kiểm tra có dữ liệu hay không.
   - Không có: hiển thị **trạng thái trống** (giá trị 0 / không có dữ liệu), luồng kết thúc.
   - Có: hiển thị **KPI cards, biểu đồ và bảng báo cáo**.
8. Center Manager xem lại KPI và biểu đồ.

### 3.2 Xuất báo cáo (tùy chọn)

1. Center Manager chọn có xuất báo cáo (**Excel / PDF**) hay không.
   - Không: luồng kết thúc.
   - Có: gửi yêu cầu xuất báo cáo.
2. Hệ thống truy vấn lại dữ liệu theo **khoảng ngày đã lọc**.
3. Hệ thống tạo file **Excel / PDF** và trả về trình duyệt.
4. Center Manager tải file về, luồng kết thúc.

### 3.3 Ràng buộc chính

- Chỉ **Center Manager** được truy cập báo cáo.
- Doanh thu chỉ tính các hóa đơn có `payment_status = 'paid'`.
- Dữ liệu xuất file luôn theo đúng bộ lọc ngày đang chọn.

## 4. Sơ đồ

![Diagram](<Flow 3b_Report Management Diagram.png>)
