# SD-03 – Package Plan (Vòng đời của gói tập)

![State Diagram Package Plan](<SD-03 - Package Plan.png>)

## 1. Sơ đồ này nói về điều gì?

Đây là **sơ đồ trạng thái (State Diagram)** của một **Package Plan** (gói tập) trong hệ thống **SmartGym**.

Một gói tập không cố định mà đi qua nhiều **trạng thái** theo thời gian: lúc mới soạn, lúc đang bán, lúc tạm ngưng, lúc ngừng hẳn. Sơ đồ cho biết:

- Gói tập có thể ở **trạng thái nào**.
- Từ trạng thái này có thể **chuyển sang trạng thái nào**.
- **Hành động nào** (Publish, Disable, Enable...) làm gói tập đổi trạng thái.

> Hiểu đơn giản: giống như một bài viết trên website, lúc đầu là *bản nháp*, sau đó *đăng*, có thể *ẩn đi* rồi *đăng lại*, và cuối cùng được *lưu trữ*.

## 2. Cách đọc sơ đồ

| Ký hiệu | Tên gọi | Ý nghĩa |
|---------|---------|---------|
| Chấm đen đặc ở trên cùng | Initial state | Điểm bắt đầu vòng đời của gói tập |
| Hình chữ nhật bo tròn màu vàng | State | Một trạng thái của gói tập |
| Mũi tên có nhãn | Transition | Việc chuyển từ trạng thái này sang trạng thái khác. Chữ trên mũi tên là **hành động gây ra** sự chuyển đổi |
| Vòng tròn có chấm đen ở dưới cùng | Final state | Điểm kết thúc vòng đời, gói tập không còn tồn tại trong luồng nghiệp vụ |

## 3. Các trạng thái của gói tập

| Trạng thái | Ý nghĩa | Ví dụ dễ hiểu |
|------------|---------|----------------|
| **Draft** (Nháp) | Gói tập vừa được tạo, đang soạn thảo và **chưa mở bán** | Quản lý nhập tên gói, giá, thời hạn nhưng chưa cho hội viên thấy |
| **Active** (Đang hoạt động) | Gói tập đã được phát hành và **đang được bán** | Hội viên thấy gói trên trang Membership và có thể đăng ký |
| **Inactive** (Tạm ngưng) | Gói tập **tạm thời ngừng bán**, vẫn có thể bật lại | Hết đợt khuyến mãi nên ẩn gói đi, sau này có thể bán lại |
| **Archived** (Lưu trữ) | Gói tập **đã ngừng hẳn**, được cất đi để lưu lại lịch sử | Gói cũ không còn dùng nữa nhưng vẫn cần tra cứu |

## 4. Các hành động chuyển trạng thái

| # | Từ | Hành động | Đến | Giải thích |
|---|----|-----------|-----|------------|
| 1 | Điểm bắt đầu | **Create** | Draft | Tạo mới một gói tập, gói bắt đầu ở trạng thái nháp |
| 2 | Draft | **Publish** | Active | Phát hành gói tập, bắt đầu mở bán |
| 3 | Active | **Disable** | Inactive | Tắt gói tập, tạm ngưng bán |
| 4 | Inactive | **Enable** | Active | Bật lại gói tập, mở bán trở lại |
| 5 | Inactive | **Archive** | Archived | Lưu trữ gói tập, ngừng sử dụng lâu dài |
| 6 | Archived | **Terminate** | Điểm kết thúc | Kết thúc vòng đời của gói tập |

## 5. Mô tả luồng từng bước

1. Quản lý **tạo** một gói tập mới (`Create`) → gói ở trạng thái **Draft**.
2. Khi đã hoàn tất thông tin, quản lý **phát hành** (`Publish`) → gói chuyển sang **Active** và được bán cho hội viên.
3. Khi cần ngừng bán tạm thời, quản lý **tắt** gói (`Disable`) → gói chuyển sang **Inactive**.
4. Từ **Inactive**, có hai lựa chọn:
   - **Bật lại** (`Enable`) → quay về **Active**. Đây là **vòng lặp** duy nhất trong sơ đồ, nghĩa là gói tập có thể được bật tắt nhiều lần.
   - **Lưu trữ** (`Archive`) → chuyển sang **Archived**.
5. Từ **Archived**, gói tập **kết thúc** (`Terminate`) và vòng đời chấm dứt.

## 6. Tóm tắt nhanh

```
Create        Publish       Disable        Archive       Terminate
  ●  ───────▶ Draft ──────▶ Active ──────▶ Inactive ───▶ Archived ───────▶ ◉
                              ▲               │
                              └───────────────┘
                                   Enable
```

## 7. Những điểm cần lưu ý khi đọc sơ đồ

- **Draft chỉ đi một chiều:** từ Draft chỉ có thể `Publish` sang Active, không thể sang trạng thái nào khác.
- **Active không thể lưu trữ trực tiếp:** muốn lưu trữ một gói đang bán, phải `Disable` trước để chuyển sang Inactive, sau đó mới `Archive`.
- **Chỉ Inactive mới có thể bật lại:** vòng `Active ⇄ Inactive` là cách để bật/tắt gói tập linh hoạt.
- **Archived là bước cuối:** từ Archived chỉ có thể `Terminate`, không có đường quay lại Active hay Inactive.
