# SD-03 – Package Plan (Vòng đời của gói tập)

![State Diagram Package Plan](<SD-03 - Package Plan.png>)

## 1. Sơ đồ nói về điều gì?

Đây là **sơ đồ trạng thái** của một **gói tập** trong hệ thống SmartGym. Sơ đồ cho biết gói tập có những trạng thái nào và hành động nào làm trạng thái thay đổi.

Gói tập chỉ có **2 trạng thái**, khớp với cột `status` (kiểu `BOOLEAN`) của bảng `packages`:

| Trạng thái | `status` | Ý nghĩa |
|------------|----------|---------|
| **Active** | `true` | Gói đang hoạt động, hội viên có thể đăng ký |
| **Inactive** | `false` | Gói đã tắt, không mở đăng ký mới |

## 2. Cách đọc sơ đồ

| Ký hiệu | Ý nghĩa |
|---------|---------|
| Chấm đen ở trên | Điểm bắt đầu |
| Hình bo tròn màu vàng | Một trạng thái của gói tập |
| Mũi tên kèm chữ | Hành động làm gói chuyển trạng thái |
| Mũi tên quay về chính nó | Hành động xảy ra nhưng trạng thái không đổi |
| Vòng tròn có chấm đen ở dưới | Điểm kết thúc: gói bị xóa khỏi hệ thống |

> `subs` là viết tắt của **subscriptions** (các đăng ký của hội viên đang dùng gói này).

## 3. Các hành động trong sơ đồ

| Hành động | Từ | Đến | Giải thích |
|-----------|----|-----|------------|
| **Create** | Điểm bắt đầu | Active | Gói mới tạo luôn ở trạng thái Active |
| **Disable** | Active | Inactive | Tắt gói |
| **Enable** | Inactive | Active | Bật lại gói |
| **Delete (has subs)** | Active | Inactive | Gói đã có người đăng ký: không xóa, chỉ tắt gói |
| **Delete (has subs)** | Inactive | Inactive | Gói đã có người đăng ký: vẫn giữ Inactive |
| **Delete (no subs)** | Active hoặc Inactive | Điểm kết thúc | Gói chưa có ai đăng ký: xóa hẳn bản ghi |

## 4. Giải thích dễ hiểu

### Bật và tắt gói
Gói mới tạo là **Active**. Quản lý có thể **Disable** để tắt gói, và **Enable** để bật lại bất cứ lúc nào. Việc này làm được nhiều lần.

### Xóa gói đã có người đăng ký (`has subs`)
Hệ thống **không xóa bản ghi**, chỉ tắt gói (chuyển sang **Inactive**). Nhờ vậy dữ liệu của các hội viên đang dùng gói vẫn được giữ nguyên. Nếu gói đang Inactive sẵn thì nó vẫn ở Inactive, đó là mũi tên quay vòng quanh trạng thái Inactive trong sơ đồ.

### Xóa gói chưa có ai đăng ký (`no subs`)
Hệ thống **xóa hẳn bản ghi** khỏi database. Đây là trường hợp duy nhất gói tập đi đến điểm kết thúc.
