# 13 - SD-02: Membership (Sơ đồ Trạng thái Gói Thành viên)

## 1. Mục tiêu
Mô tả vòng đời và các bước chuyển đổi trạng thái của một **Đăng ký gói thành viên (`subscriptions`)** trong hệ thống **Sport Center Management System** (thuộc **Flow 1 – User & Membership Management**), từ lúc hội viên đăng ký, xác nhận kích hoạt, gia hạn khi hết hạn cho tới tạm ngưng hoặc hủy gói.

*(Phạm vi bản 3 tuần đã lược bỏ trạng thái đóng băng gói `Frozen / Unfreeze` cho gọn và khớp với code thực tế.)*

---

## 2. Các trạng thái chính (States)

| Trạng thái | Ý nghĩa | Quyền sử dụng dịch vụ |
|---|---|---|
| **Pending** | Hội viên vừa đăng ký gói tập (`Register Membership`), đang chờ lễ tân xác nhận thanh toán tại quầy. | Chưa thể đặt lớp hoặc check-in vào trung tâm. |
| **Active** | Gói thành viên đã được xác nhận kích hoạt (`Approve Membership`), kích hoạt lại (`Reactivate`) hoặc gia hạn (`Renew`). | Được phép check-in tại quầy và đặt lớp học theo quyền lợi gói còn hạn (`end_date >= today`). |
| **Suspended** | Gói bị quản lý tạm khóa (`Suspend Membership`) do vi phạm nội quy hoặc sự cố thanh toán. | Tạm chặn check-in và đặt lớp mới cho đến khi được mở lại (`Reactivate Membership`). |
| **Expired** | Gói tập tự động hết hạn (`Membership Expires`) khi vượt quá ngày kết thúc `end_date`. | Không thể check-in hoặc đặt lớp mới; hội viên có thể gia hạn (`Renew Membership`) để quay lại trạng thái `Active`. |
| **Cancelled** | Gói bị hủy bỏ (`Cancel Membership`) trước hoặc sau khi sử dụng. | Kết thúc vòng đời gói (`End Membership`), không thể kích hoạt lại. |

---

## 3. Bảng chuyển đổi trạng thái (State Transitions)

| Trạng thái đầu | Sự kiện / Hành động | Trạng thái sau | Tác nhân thực hiện |
|---|---|---|---|
| `Start` | `Register Membership` | **Pending** | Member / Receptionist |
| **Pending** | `Approve Membership` | **Active** | Receptionist / SmartGym System *(sau khi xác nhận thanh toán)* |
| **Active** | `Suspend Membership` | **Suspended** | Center Manager |
| **Suspended** | `Reactivate Membership` | **Active** | Center Manager |
| **Active** | `Membership Expires` | **Expired** | SmartGym System *(tự động kiểm tra hết hạn)* |
| **Expired** | `Renew Membership` | **Active** | Member / Receptionist *(gia hạn & xác nhận thanh toán)* |
| **Active** | `Cancel Membership` | **Cancelled** | Member / Receptionist / Center Manager |
| **Cancelled** | `End Membership` | `End` | SmartGym System |

---

## 4. Sơ đồ Trạng thái SD-02 (Membership)

![SD-02 - Membership](./sd-02-membership.drawio.png)

---

## 5. File nguồn & Liên kết hệ thống
* **Ảnh sơ đồ (nhúng sẵn XML Draw.io):** [`./sd-02-membership.drawio.png`](./sd-02-membership.drawio.png)
* **Bảng DB liên quan:** `subscriptions` (`payment_status`, `start_date`, `end_date`), `packages`, `invoices`, `audit_logs`
* **API liên quan (Flow 1 & Flow 3):** `POST /api/subscriptions`, `POST /api/subscriptions/{id}/renew`, `GET /api/subscriptions/me`
