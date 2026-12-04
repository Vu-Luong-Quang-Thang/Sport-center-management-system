# 01 - Context Diagram (Sơ đồ Ngữ cảnh Hệ thống)

## 1. Mục tiêu
Sơ đồ ngữ cảnh mô tả tổng quan ranh giới của **Sport Center Management System** (bản rút gọn Block 3 tuần) cùng toàn bộ các luồng dữ liệu ra/vào giữa hệ thống với **4 vai trò người dùng chính** và **1 dịch vụ bên ngoài (Google Gemini AI)**.

Phạm vi đã lược bỏ các nghiệp vụ ngoài đề bài 3 tuần (bán lẻ POS, ví điện tử hội viên, cổng thanh toán webhook SePay, đánh giá sao và đổi ca huấn luyện viên).

---

## 2. Đối tượng tham gia (Actors & External Systems)

| Đối tượng | Loại | Luồng dữ liệu gửi vào Hệ thống (Input) | Luồng dữ liệu nhận từ Hệ thống (Output) |
|---|---|---|---|
| **Member** *(Học viên / Thành viên)* | Actor | • Thông tin đăng ký tài khoản & cập nhật hồ sơ<br>• Yêu cầu đặt/hủy lớp học<br>• Yêu cầu đăng ký/gia hạn gói tập<br>• Câu hỏi gửi AI Assistant<br>• Yêu cầu hỗ trợ (Support requests) | • Lịch học & số chỗ trống các lớp<br>• Xác nhận đăng ký lớp<br>• Hóa đơn & biên lai thanh toán<br>• Phản hồi AI, kế hoạch tập & nhận xét HLV<br>• Thông báo lịch học & thời hạn gói tập |
| **Receptionist** *(Nhân viên Lễ tân)* | Actor | • Đăng ký hội viên mới tại quầy & tra cứu hội viên<br>• Hỗ trợ đặt/hủy lớp cho hội viên<br>• Xác nhận check-in tại quầy<br>• Ghi nhận thanh toán tại quầy & yêu cầu hỗ trợ | • Trạng thái hợp lệ khi check-in<br>• Tình trạng sĩ số lớp & xác nhận đặt lớp<br>• Trạng thái & thời hạn gói tập của hội viên<br>• Hóa đơn thanh toán để in/xuất PDF |
| **Coach** *(Huấn luyện viên)* | Actor | • Điểm danh buổi tập & kế hoạch tập luyện<br>• Đánh giá tiến độ, nhận xét & giao bài tập<br>• Câu hỏi gửi AI Assistant (gợi ý bài tập & thông tin lớp) | • Lịch giảng dạy được phân công & danh sách học viên<br>• Mục tiêu tập luyện, lịch sử điểm danh & kết quả tập của học viên |
| **Center Manager** *(Quản lý Trung tâm)* | Actor | • Thiết lập lớp học, bộ môn, phòng tập, lịch & phân công HLV<br>• Cấu hình gói thành viên, học phí, thời hạn & phân quyền | • Báo cáo doanh thu, số lượng thành viên & tình trạng đăng ký lớp<br>• Nhật ký thao tác quan trọng (Audit logs) & quản lý nhân sự/hội viên |
| **AI Service (Google Gemini)** | External System | • Phản hồi hướng dẫn tập luyện ngôn ngữ tự nhiên & gợi ý thao tác nhanh (Quick Actions) | • Prompt ngữ cảnh tóm tắt theo vai trò (`Member` / `Coach`) |

---

## 3. Sơ đồ Ngữ cảnh (Context Diagram)

![Context Diagram](./context-diagram.drawio.png)

---

## 4. File nguồn
* **Ảnh sơ đồ (có nhúng sẵn XML Draw.io để chỉnh sửa trực tiếp):** [`./context-diagram.drawio.png`](./context-diagram.drawio.png)
* *Mẹo:* File `.drawio.png` vừa hiển thị trực tiếp như ảnh trên GitHub, vừa có thể mở trực tiếp bằng [diagrams.net](https://app.diagrams.net) để chỉnh sửa lại bất cứ lúc nào.

