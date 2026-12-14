# 🏋️ Gym Management System – Database Schema

Tài liệu mô tả sơ đồ quan hệ thực thể (ERD) của hệ thống quản lý phòng tập / câu lạc bộ thể thao. Cơ sở dữ liệu gồm **29 bảng**, chia thành 8 nhóm chức năng.

![ERD](Database_Schema.png)

> 💡 Ảnh khá rộng, hãy bấm vào ảnh và chọn **Download / Open original** để xem rõ chi tiết.

---

## 📑 Mục lục

1. [Quy ước](#-quy-ước)
2. [Tổng quan các nhóm bảng](#-tổng-quan-các-nhóm-bảng)
3. [Mô tả chi tiết từng nhóm](#-mô-tả-chi-tiết-từng-nhóm)
4. [Các quan hệ chính](#-các-quan-hệ-chính)
5. [Ghi chú thiết kế](#-ghi-chú-thiết-kế)

---

## 📌 Quy ước

| Ký hiệu | Ý nghĩa |
|---|---|
| `PK` | Khóa chính (Primary Key) |
| `FK` | Khóa ngoại (Foreign Key) |
| `uuid` | Định danh duy nhất toàn cục |
| `jsonb` | Dữ liệu JSON (PostgreSQL) |
| `timestamptz` | Thời gian có múi giờ |

**Màu sắc trong sơ đồ**

| Màu | Nhóm |
|---|---|
| 🟨 Vàng | Gói tập & đăng ký (Packages / Subscriptions) |
| 🟩 Xanh lá | Cơ sở, môn thể thao, lớp học |
| 🟦 Xanh dương | Người dùng, phân quyền, huấn luyện viên |
| 🟥 Đỏ | Hóa đơn (Invoices) |
| 🟧 Cam | Hoạt động: điểm danh, kế hoạch tập, thông báo, chỉ số cơ thể |
| 🟪 Tím | Hệ thống: nhật ký, hỗ trợ |

---

## 🗂 Tổng quan các nhóm bảng

| Nhóm | Các bảng |
|---|---|
| **Người dùng & phân quyền** | `ROLES`, `USERS` |
| **Huấn luyện viên** | `COACHES`, `COACH_PROFILES`, `COACH_SPORTS` |
| **Gói tập & đăng ký** | `PACKAGES`, `PACKAGE_FEATURES`, `MEMBERSHIP_BENEFITS`, `PACKAGE_SPORTS`, `SUBSCRIPTIONS`, `SUBSCRIPTION_SPORTS` |
| **Cơ sở, môn thể thao & lớp học** | `FACILITIES`, `SPORTS`, `CLASSES`, `CLASS_BOOKINGS` |
| **Điểm danh & đánh giá** | `CHECK_IN_LOGS`, `CLASS_ATTENDANCE_SHEETS`, `CLASS_ATTENDANCE_RECORDS`, `COACH_ASSESSMENTS` |
| **Kế hoạch tập luyện** | `WORKOUT_PLANS`, `WORKOUT_PLAN_EXERCISES`, `HOMEWORK_PROGRESS`, `BODY_METRICS` |
| **Hóa đơn** | `INVOICES`, `INVOICE_ITEMS` |
| **Giao tiếp & hệ thống** | `NOTIFICATIONS`, `COMMUNICATIONS`, `SUPPORT_TICKETS`, `AUDIT_LOGS` |

---

## 📖 Mô tả chi tiết từng nhóm

### 1. Người dùng & phân quyền

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `ROLES` | Danh sách vai trò (ví dụ: center_manager,receptionist, coach, member). | `id`, `name`, `description` |
| `USERS` | Bảng trung tâm của hệ thống, lưu mọi tài khoản (hội viên, huấn luyện viên, nhân viên). | `role_id` (FK), `full_name`, `phone_number`, `email`, `password_hash`, `date_of_birth`, `gender`, `emergency_contact`, `member_code`, `training_goal`, `training_level`, `status` |

### 2. Huấn luyện viên

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `COACHES` | Thông tin cơ bản của huấn luyện viên, gắn với một `USERS`. | `user_id` (FK), `specialty`, `bio`, `experience_years`, `rating`, `status` |
| `COACH_PROFILES` | Hồ sơ mở rộng của huấn luyện viên (quan hệ 1–1 với `USERS`, `user_id` vừa là PK vừa là FK). | `specialties`, `certifications`, `experience_years`, `bio` |
| `COACH_SPORTS` | Bảng trung gian N–N giữa huấn luyện viên và môn thể thao. | `coach_id` (FK), `sport_id` (FK) |

### 3. Gói tập & đăng ký

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `PACKAGES` | Danh mục các gói tập (khóa chính kiểu `varchar`). | `name`, `tagline`, `package_type`, `monthly_price`, `yearly_price`, `description`, `status`, `catalog_json` |
| `PACKAGE_FEATURES` | Các tính năng nổi bật của một gói. | `package_id` (FK), `feature_text`, `is_highlighted` |
| `MEMBERSHIP_BENEFITS` | Quyền lợi hội viên của một gói. | `package_id` (FK), `benefit_type`, `benefit_value`, `description` |
| `PACKAGE_SPORTS` | Bảng trung gian N–N: gói tập áp dụng cho những môn nào. | `package_id` (FK), `sport_id` (FK) |
| `SUBSCRIPTIONS` | Đăng ký gói tập của hội viên, kèm thông tin thanh toán và khuyến mãi. | `user_id`, `package_id`, `sport_id`, `facility_id` (FK), `total_amount`, `billing_period`, `payment_method`, `payment_status`, `start_date`, `end_date`, `auto_renew`, `duration_months`, `discount_pct`, `discount_amount`, `package_snapshot_json`, `paid_at` |
| `SUBSCRIPTION_SPORTS` | Bảng trung gian N–N: các môn mà một đăng ký được sử dụng. | `subscription_id` (FK), `sport_id` (FK) |

> `package_snapshot_json` lưu bản chụp nội dung gói tại thời điểm mua, giúp dữ liệu cũ không bị ảnh hưởng khi gói thay đổi sau này.

### 4. Cơ sở, môn thể thao & lớp học

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `FACILITIES` | Các cơ sở / chi nhánh. | `name`, `address`, `hotline`, `status`, `image_url` |
| `SPORTS` | Danh sách môn thể thao. | `name`, `description`, `image_url`, `status` |
| `CLASSES` | Buổi / lớp học theo lịch. | `sport_id`, `coach_id`, `facility_id` (FK), `class_name`, `schedule_time`, `duration_minutes`, `capacity`, `current_enrolled`, `level`, `room`, `status`, `approval_status` |
| `CLASS_BOOKINGS` | Hội viên đặt chỗ vào lớp. | `user_id`, `class_id`, `subscription_id` (FK), `status` |

### 5. Điểm danh & đánh giá

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `CHECK_IN_LOGS` | Nhật ký ra / vào phòng tập. | `user_id`, `facility_id`, `subscription_id` (FK), `check_in_time`, `check_out_time`, `method` |
| `CLASS_ATTENDANCE_SHEETS` | Phiếu điểm danh của một buổi học (1–1 với buổi học, `session_id` vừa là PK vừa là FK). Có phiên bản và trạng thái chốt. | `state`, `version`, `finalized_by` (FK), `finalized_at`, `updated_at` |
| `CLASS_ATTENDANCE_RECORDS` | Chi tiết điểm danh từng hội viên trong buổi học. | `session_id`, `member_id` (FK), `status`, `note`, `updated_at` |
| `COACH_ASSESSMENTS` | Đánh giá của huấn luyện viên về hội viên sau buổi học. | `coach_id`, `session_id`, `member_id` (FK), `completion`, `metrics_json`, `comment`, `next_step` |

### 6. Kế hoạch tập luyện & tiến độ

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `WORKOUT_PLANS` | Kế hoạch tập luyện của hội viên. Hỗ trợ phiên bản, quy trình duyệt, lưu trữ và gợi ý bằng AI. | `user_id`, `coach_id`, `sport_id` (FK), `plan_name`, `goal`, `level`, `start_date`, `end_date`, `version`, `parent_plan_id`, `source`, `ai_metadata_json`, `approved_by`, `approved_at`, `approval_note`, `archived_by`, `archived_at` |
| `WORKOUT_PLAN_EXERCISES` | Các bài tập trong một kế hoạch. | `plan_id` (FK), `name`, `sets`, `reps`, `rest`, `duration`, `note`, `exercise_order` |
| `HOMEWORK_PROGRESS` | Theo dõi tiến độ bài tập về nhà được giao. | `communication_id`, `member_id`, `plan_id`, `assigned_by` (FK), `status`, `progress_pct`, `assigned_date`, `due_date`, `completed_at`, `notes` |
| `BODY_METRICS` | Lịch sử chỉ số cơ thể của hội viên. | `user_id` (FK), `weight`, `height`, `body_fat`, `muscle_mass`, `bmi`, `recorded_at` |

### 7. Hóa đơn

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `INVOICES` | Hóa đơn thanh toán, có theo dõi giao nhận (fulfillment). | `user_id`, `created_by`, `facility_id`, `assigned_to` (FK), `total_amount`, `payment_method`, `payment_status`, `paid_at`, `fulfillment_method`, `fulfillment_status`, `delivery_location`, `fulfilled_at` |
| `INVOICE_ITEMS` | Các dòng chi tiết của hóa đơn. | `invoice_id` (FK), `quantity`, `unit_price` |

### 8. Giao tiếp & hệ thống

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `NOTIFICATIONS` | Thông báo gửi tới người dùng. Dùng `target_type` + `target_id` để trỏ tới đối tượng liên quan (quan hệ đa hình). | `sender_id`, `user_id` (FK), `target_type`, `target_id`, `type`, `state`, `title`, `message`, `deadline`, `is_read` |
| `COMMUNICATIONS` | Tin nhắn / bài giao từ huấn luyện viên đến hội viên (có hạn nộp và trạng thái xuất bản). | `user_id`, `coach_id` (FK), `title`, `message`, `type`, `target_type`, `target_id`, `deadline`, `state`, `is_read`, `published_at` |
| `SUPPORT_TICKETS` | Yêu cầu hỗ trợ của hội viên. | `member_id`, `handled_by` (FK), `category`, `subject`, `description`, `status`, `resolution_note`, `resolved_at` |
| `AUDIT_LOGS` | Nhật ký kiểm toán: ai làm gì, giá trị trước và sau khi thay đổi. | `actor_id` (FK), `action`, `entity_type`, `entity_id`, `old_value`, `new_value`, `ip_address` |

---

## 🔗 Các quan hệ chính

| Quan hệ | Loại | Ý nghĩa |
|---|---|---|
| `ROLES` → `USERS` | 1 – N | Một vai trò có nhiều người dùng. |
| `USERS` → `COACHES` | 1 – 1 | Mỗi huấn luyện viên là một người dùng. |
| `USERS` → `COACH_PROFILES` | 1 – 1 | Hồ sơ mở rộng của huấn luyện viên. |
| `COACHES` ↔ `SPORTS` (qua `COACH_SPORTS`) | N – N | Huấn luyện viên dạy nhiều môn. |
| `PACKAGES` ↔ `SPORTS` (qua `PACKAGE_SPORTS`) | N – N | Gói tập áp dụng cho nhiều môn. |
| `PACKAGES` → `PACKAGE_FEATURES` / `MEMBERSHIP_BENEFITS` | 1 – N | Một gói có nhiều tính năng và quyền lợi. |
| `USERS` → `SUBSCRIPTIONS` | 1 – N | Một hội viên có nhiều lượt đăng ký. |
| `PACKAGES` → `SUBSCRIPTIONS` | 1 – N | Một gói có nhiều lượt đăng ký. |
| `SUBSCRIPTIONS` ↔ `SPORTS` (qua `SUBSCRIPTION_SPORTS`) | N – N | Đăng ký dùng được nhiều môn. |
| `FACILITIES` → `CLASSES` | 1 – N | Một cơ sở có nhiều lớp. |
| `SPORTS` → `CLASSES` | 1 – N | Một môn có nhiều lớp. |
| `COACHES` → `CLASSES` | 1 – N | Một huấn luyện viên phụ trách nhiều lớp. |
| `CLASSES` → `CLASS_BOOKINGS` | 1 – N | Một lớp có nhiều lượt đặt chỗ. |
| `CLASSES` → `CLASS_ATTENDANCE_SHEETS` | 1 – 1 | Mỗi buổi học có một phiếu điểm danh. |
| `CLASSES` → `CLASS_ATTENDANCE_RECORDS` | 1 – N | Mỗi buổi có nhiều bản ghi điểm danh. |
| `CLASSES` → `COACH_ASSESSMENTS` | 1 – N | Mỗi buổi có nhiều đánh giá. |
| `USERS` → `CHECK_IN_LOGS` | 1 – N | Hội viên có nhiều lần check-in. |
| `USERS` → `INVOICES` → `INVOICE_ITEMS` | 1 – N – N | Hội viên có nhiều hóa đơn, mỗi hóa đơn có nhiều dòng chi tiết. |
| `USERS` → `WORKOUT_PLANS` → `WORKOUT_PLAN_EXERCISES` | 1 – N – N | Hội viên có nhiều kế hoạch, mỗi kế hoạch có nhiều bài tập. |
| `WORKOUT_PLANS` → `HOMEWORK_PROGRESS` | 1 – N | Theo dõi tiến độ từng bài tập về nhà. |
| `COMMUNICATIONS` → `HOMEWORK_PROGRESS` | 1 – N | Bài giao gắn với tiến độ hoàn thành. |
| `USERS` → `BODY_METRICS` | 1 – N | Lịch sử chỉ số cơ thể. |
| `USERS` → `NOTIFICATIONS` / `COMMUNICATIONS` | 1 – N | Người dùng nhận nhiều thông báo và tin nhắn. |
| `USERS` → `SUPPORT_TICKETS` / `AUDIT_LOGS` | 1 – N | Yêu cầu hỗ trợ và nhật ký thao tác. |

---

## 📝 Ghi chú thiết kế

- **Khóa chính:** hầu hết các bảng dùng `uuid`, riêng `PACKAGES.id` dùng `varchar` (có thể là mã gói dễ đọc như `basic`, `premium`). Các cột `package_id` ở bảng khác cũng là `varchar` tương ứng.
- **Quan hệ 1–1 dùng PK kiêm FK:** `COACH_PROFILES.user_id` và `CLASS_ATTENDANCE_SHEETS.session_id` vừa là khóa chính vừa là khóa ngoại.
- **Quan hệ đa hình:** `NOTIFICATIONS` và `COMMUNICATIONS` dùng cặp `target_type` + `target_id` để trỏ tới nhiều loại đối tượng khác nhau, nên không có ràng buộc FK cứng ở cột `target_id`.
- **Snapshot & JSON:** `package_snapshot_json`, `catalog_json`, `metrics_json`, `ai_metadata_json` dùng `jsonb` để lưu dữ liệu linh hoạt hoặc bản chụp tại một thời điểm.
- **Quy trình duyệt và phiên bản:** `WORKOUT_PLANS` có `version`, `parent_plan_id`, `approved_*`, `archived_*`; `CLASS_ATTENDANCE_SHEETS` có `version`, `state`, `finalized_*`.
- **Kiểm toán:** `AUDIT_LOGS` lưu `old_value` / `new_value` dạng `jsonb` và `ip_address` để truy vết thay đổi.
- **Lưu ý:** `COACHES` và `COACH_PROFILES` có một số cột trùng nhau (`experience_years`, `bio`, `speciality` / `specialties`). Có thể cân nhắc gộp hoặc phân định rõ vai trò hai bảng này.

---

## 🔄 Mở rộng Schema P0 sau Demo (`20261214_p0_post_demo_foundation.sql`)

Để đáp ứng kế hoạch sửa đổi P0 sau buổi demo của giảng viên (`Backend/Database/Migrations/20261214_p0_post_demo_foundation.sql`), schema được bổ sung **3 bảng mới** và mở rộng cột trên các bảng hiện có mà không phá vỡ dữ liệu cũ:

### Bảng mới (3 bảng → tổng 32 bảng ở P0)

| Bảng | Mô tả | Cột chính |
|---|---|---|
| `FACILITY_SPORTS` | Liên kết N–N xác định những bộ môn được tổ chức tại từng cơ sở. | `id` (PK), `facility_id` (FK), `sport_id` (FK), `status`, `created_at` |
| `ROOMS` | Phòng tập trực thuộc từng cơ sở, có sức chứa tối đa và loại phòng. | `id` (PK), `facility_id` (FK), `sport_id` (FK nullable), `name`, `max_capacity`, `room_type`, `status`, `created_at` |
| `ROOM_SPORTS` | Liên kết N–N xác định những bộ môn phù hợp với từng phòng tập (rỗng = phòng đa năng). | `id` (PK), `room_id` (FK), `sport_id` (FK) |

### Cột mở rộng trên các bảng hiện có

| Bảng | Cột bổ sung | Mục đích nghiệp vụ |
|---|---|---|
| `COACHES` | `facility_id` (FK → `facilities.id`) | Ràng buộc 1 HLV trực thuộc đúng 1 cơ sở, vẫn dạy được nhiều môn qua `COACH_SPORTS`. |
| `SPORTS` | `supports_private_class`, `requires_private_class` | Đánh dấu bộ môn đặc thù hỗ trợ hoặc bắt buộc mở lớp riêng (1-1 / nhóm nhỏ). |
| `CLASSES` | `room_id` (FK → `rooms.id`), `series_id`, `session_number`, `class_type` (`group` / `private`) | Ràng buộc sĩ số lớp <= `rooms.max_capacity`, gom nhóm chuỗi lịch nhiều buổi và phân loại lớp nhóm/riêng. Giữ nguyên cột `room` để tương thích ngược. |
| `PACKAGES` | `tier_rank`, `facility_scope` (`single_facility` / `all_facilities`), `class_discount_pct` | Phân hạng gói phục vụ Upgrade/Downgrade và giới hạn phạm vi cơ sở (Basic 1 cơ sở, Standard/Premium toàn hệ thống). |
| `SUBSCRIPTIONS` | `quantity`, `change_type` (`new` / `renew` / `upgrade` / `downgrade`), `previous_subscription_id` (FK), `credit_applied` | Hỗ trợ mua nhiều chu kỳ/tháng và khấu trừ Proration khi nâng cấp gói. |
| `INVOICES` / `INVOICE_ITEMS` | `invoices.invoice_type`, `invoice_items.description` | Phân loại rõ nguồn hóa đơn (`membership`, `renew`, `upgrade`, `downgrade`, `single_pass`) và diễn giải dòng khấu trừ. |

### Sơ đồ ERD phần mở rộng P0 (Mermaid)

> Ảnh `Database_Schema.png` phía trên là bản chụp raster 29 bảng nền ban đầu (không có file nguồn `.drawio` trong repo). Sơ đồ Mermaid dưới đây mô tả đầy đủ các bảng và khóa ngoại được bổ sung ở P0 (`20261214_p0_post_demo_foundation.sql`):

```mermaid
erDiagram
    FACILITIES ||--o{ ROOMS : "owns (facility_id)"
    FACILITIES ||--o{ FACILITY_SPORTS : "offers"
    SPORTS ||--o{ FACILITY_SPORTS : "offered_at"
    ROOMS ||--o{ ROOM_SPORTS : "supports"
    SPORTS ||--o{ ROOM_SPORTS : "allowed_in"
    SPORTS ||--o{ ROOMS : "dedicated_sport (sport_id?)"
    FACILITIES ||--o{ COACHES : "employs (1 coach = 1 facility)"
    ROOMS ||--o{ CLASSES : "hosts (room_id, triggers sync room)"
    PACKAGES ||--o{ SUBSCRIPTIONS : "tier_rank / facility_scope"
    SUBSCRIPTIONS ||--o{ SUBSCRIPTIONS : "previous_subscription_id"
    SUBSCRIPTIONS ||--o{ INVOICES : "invoice_type"
    INVOICES ||--o{ INVOICE_ITEMS : "description"

    FACILITY_SPORTS {
        uuid id PK
        uuid facility_id FK
        uuid sport_id FK
        boolean status
        timestamptz created_at
    }

    ROOMS {
        uuid id PK
        uuid facility_id FK
        uuid sport_id FK "nullable"
        varchar name
        int max_capacity
        varchar room_type
        boolean status
        timestamptz created_at
    }

    ROOM_SPORTS {
        uuid id PK
        uuid room_id FK
        uuid sport_id FK
    }
```

### Đồng bộ ngược `classes.room` ↔ `classes.room_id`
- Trigger `trg_classes_sync_room_name` (`BEFORE INSERT OR UPDATE OF room_id, room ON public.classes`): tự động gán `classes.room = rooms.name` mỗi khi `room_id` có giá trị.
- Trigger `trg_rooms_sync_classes_room_name` (`AFTER UPDATE OF name ON public.rooms`): tự động cập nhật `classes.room` của các lớp tham chiếu khi đổi tên phòng.

> Các bảng/cột P1 như `expenses`, `refunds`, `class_series`, `classes.price` / `class_fee` chưa thêm ở migration P0 này.
