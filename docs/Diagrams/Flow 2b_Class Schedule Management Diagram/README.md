# Flow 2b – Class Schedule Management (Quản lý lịch lớp học)

![Class Schedule Management Diagram](<Flow 2b_Class Schedule Management Diagram.png>)

## 1. Sơ đồ nói về điều gì?

Đây là **sơ đồ hoạt động (Activity Diagram) dạng swimlane** mô tả quy trình **Quản lý trung tâm tạo hoặc cập nhật một lớp học** trong hệ thống SmartGym: từ lúc nhập thông tin lớp, hệ thống kiểm tra trùng lịch, lưu và công bố lịch, cho đến khi huấn luyện viên (Coach) được báo về lớp được giao.

## 2. Ba tác nhân trong sơ đồ (Swimlane)

| Lane | Vai trò |
|------|---------|
| **Center Manager** | Quản lý trung tâm: tạo hoặc cập nhật lớp, xếp phòng, xếp lịch, giao Coach, xem kết quả. |
| **SmartGym System** | Hệ thống: kiểm tra trùng lịch, lưu lớp, công bố lịch, gửi thông báo. |
| **Coach** | Huấn luyện viên: nhận thông báo và xem lớp được giao trên lịch của mình. |

## 3. Cách đọc sơ đồ

| Ký hiệu | Ý nghĩa |
|---------|---------|
| Chấm đen đặc | Điểm bắt đầu |
| Hình bo tròn | Một hành động (bước xử lý) |
| Hình thoi | Điểm quyết định, có nhánh **Yes** và **No** |
| Vòng tròn có chấm đen | Điểm kết thúc |
| Mũi tên | Hướng đi của luồng xử lý |

## 4. Giải thích luồng từng bước

### Bước 1: Center Manager nhập thông tin lớp
1. Luồng bắt đầu ở lane **Center Manager**.
2. Manager **tạo hoặc cập nhật lớp**: nhập thông tin lớp, chọn phòng, chọn lịch học và chọn Coach phụ trách (`Create/Update Class, Room, Schedule & Assign Coach`).

### Bước 2: Hệ thống kiểm tra trùng lịch
3. Hệ thống **kiểm tra xung đột lịch của phòng và của Coach** (`Check Room & Coach Schedule Conflicts`), để chắc chắn không có hai lớp dùng cùng một phòng hoặc cùng một Coach trong cùng thời điểm.
4. **Điểm quyết định `Schedule Conflict Found?`** (có trùng lịch không):
   - **Yes (có trùng):** hệ thống **báo lỗi xung đột** (`Display Conflict Error`). Luồng **quay lại bước 2** để Manager chỉnh lại phòng, lịch hoặc Coach, rồi gửi lại.
   - **No (không trùng):** chuyển sang bước 3.

### Bước 3: Lưu lớp và thông báo
5. Hệ thống **lưu lớp và công bố lịch** (`Save Class & Publish Schedule`).
6. Hệ thống **gửi thông báo cho Coach được giao** (`Send Notification to Assigned Coach`).

### Bước 4: Hai bên nhận kết quả
Sau khi gửi thông báo, luồng tách thành hai nhánh chạy song song:
- **Coach:** xem lớp được giao trên lịch của mình (`View Assigned Class on Schedule`), rồi kết thúc.
- **Center Manager:** xem lớp đã được công bố cùng thông báo thành công (`View Published Class & Success Message`), rồi kết thúc.

## 5. Các điểm rẽ nhánh và vòng lặp

| Điểm quyết định | Điều kiện | Kết quả |
|-----------------|-----------|---------|
| `Schedule Conflict Found?` | **Yes** | Hiển thị lỗi xung đột, quay lại để Manager sửa thông tin lớp |
| `Schedule Conflict Found?` | **No** | Lưu lớp, công bố lịch và gửi thông báo cho Coach |

Vòng lặp duy nhất là **Yes → Display Conflict Error → quay lại bước nhập thông tin**: Manager phải sửa cho đến khi không còn trùng lịch thì lớp mới được lưu.

## 6. Hai điểm kết thúc

Sơ đồ có **2 điểm kết thúc**, vì sau khi thông báo được gửi thì Coach và Center Manager mỗi bên hoàn thành phần việc của mình độc lập:

- Lane **Coach**: kết thúc sau khi xem lớp được giao.
- Lane **Center Manager**: kết thúc sau khi xem lớp đã công bố và thông báo thành công.
