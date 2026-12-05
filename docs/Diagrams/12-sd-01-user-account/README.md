# 12 - SD-01: User Account (Sơ đồ Trạng thái Tài khoản Người dùng)

## 1. Mục tiêu
Mô tả vòng đời và các bước chuyển đổi trạng thái của một **Tài khoản người dùng (`users`)** trong hệ thống **Sport Center Management System** (thuộc **Flow 1 – User & Membership Management**), áp dụng cho việc đăng ký, kích hoạt, tạm khóa, ngưng hoạt động và chấm dứt tài khoản.

---

## 2. Các trạng thái chính (States)

| Trạng thái | Ý nghĩa | Quyền truy cập hệ thống |
|---|---|---|
| **Registered** | Tài khoản vừa được tạo qua luồng đăng ký (`Register Account`), chờ hoàn tất xác nhận/kích hoạt. | Chưa sử dụng đầy đủ dịch vụ cho tới khi kích hoạt. |
| **Active** | Tài khoản đang hoạt động bình thường sau khi được kích hoạt (`Approve` / `Reactivate`). | Đăng nhập và sử dụng đầy đủ tính năng theo đúng vai trò (`Member`, `Coach`, `Receptionist`, `Center Manager`). |
| **Suspended** | Tài khoản bị quản lý tạm khóa (`Suspend`) do vi phạm quy định hoặc cần kiểm tra. | Bị chặn đăng nhập cho đến khi quản lý mở lại (`Reactivate`). |
| **Inactive** | Tài khoản tạm ngưng hoạt động (`Deactivate`) khi người dùng ngừng sử dụng hoặc nhân sự nghỉ tạm thời. | Không thể đăng nhập; có thể kích hoạt lại (`Reactivate`) hoặc chấm dứt vĩnh viễn (`Terminate Account`). |

---

## 3. Bảng chuyển đổi trạng thái (State Transitions)

| Trạng thái đầu | Sự kiện / Hành động | Trạng thái sau | Tác nhân thực hiện |
|---|---|---|---|
| `Start` | `Register Account` | **Registered** | Member / Receptionist / Center Manager |
| **Registered** | `Approve` | **Active** | SmartGym System / Center Manager |
| **Active** | `Suspend` | **Suspended** | Center Manager |
| **Suspended** | `Reactivate` | **Active** | Center Manager |
| **Active** | `Deactivate` | **Inactive** | Center Manager / Member |
| **Inactive** | `Reactivate` | **Active** | Center Manager |
| **Inactive** | `Terminate Account` | `End` | Center Manager |

---

## 4. Sơ đồ Trạng thái SD-01 (User Account)

![SD-01 - User Account](./sd-01-user-account.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./sd-01-user-account.drawio.png`](./sd-01-user-account.drawio.png)
* **Bảng DB liên quan:** `users` (`status` kiểu `BOOLEAN`), `roles`, `audit_logs`
  * *Ghi chú ánh xạ DB (Block 3 tuần):* `Active` tương ứng `users.status = true` (tài khoản đăng ký mới qua `POST /api/auth/register` tự kích hoạt ngay và hỗ trợ xác thực email qua `POST /api/auth/verify-email`); `Suspended` / `Inactive` tương ứng `users.status = false` kèm ghi vết chi tiết trong `audit_logs`.
* **API liên quan (Flow 1):** `POST /api/auth/register`, `POST /api/auth/verify-email`, `PUT /api/users/{id}/status`
