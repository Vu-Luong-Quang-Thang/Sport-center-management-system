# Kiến trúc & Quy ước Phân loại Thư mục Backend (`Backend/`)

Tài liệu này giúp cả 5 thành viên đặt đúng chỗ ngay từ đầu, tránh dồn chung file vào một nơi gây rối hoặc đụng độ (`merge conflict`) khi gộp nhánh.

---

## 1. Sơ đồ 5 Project theo Clean Architecture

```text
Backend/
├── SmartGym.slnx
├── ARCHITECTURE.md
│
├── SmartGym.Domain/               # 1. Thực thể (Entities), Enums, hằng số & luật nghiệp vụ thuần C#
│   ├── Common/                    # BaseEntity, DomainException
│   ├── Constants/                 # RoleNames (center_manager, receptionist, coach, member)
│   ├── Enums/                     # UserRole, UserStatus, ...
│   └── Entities/                  # Các thực thể DB (Role, User, Package, Subscription, Sport, Facility, ...)
│
├── SmartGym.Application/          # 2. Use Cases, DTOs/Contracts, Interfaces (KHÔNG phụ thuộc EF Core / Web)
│   ├── Common/                    # AppExceptions (NotFound, Conflict, Forbidden), PagedResult<T>
│   ├── Abstractions/              # Interfaces dùng chung (ICurrentUserService, IPasswordHasher, IEmailService)
│   ├── Auth/                      # [Person 1] Đăng ký, đăng nhập, JWT, khôi phục mật khẩu
│   ├── Users/                     # [Person 2] Quản lý hồ sơ người dùng, nhân sự, HLV
│   ├── Memberships/               # [Person 2] Gói tập (Packages), đăng ký/gia hạn (Subscriptions)
│   ├── Sports/                    # [Person 3] Bộ môn thể thao & liên kết HLV-Bộ môn
│   ├── Facilities/                # [Person 3] Cơ sở / phòng tập & kiểm tra sức chứa
│   ├── Classes/                   # [Person 4] Quản lý lớp học, lịch dạy & phân công HLV
│   ├── Bookings/                  # [Person 5] Đặt lớp / hủy lớp & lịch cá nhân
│   └── DependencyInjection.cs     # partial class DependencyInjection (AddApplication)
│
├── SmartGym.Infrastructure/       # 3. Truy cập CSDL PostgreSQL (EF Core 8), Bảo mật JWT/BCrypt, Email/File
│   ├── Persistence/
│   │   ├── SmartGymDbContext.cs               # File gốc (KHÔNG sửa trực tiếp khi thêm bảng mới!)
│   │   ├── SmartGymDbContext.Identity.cs      # [Person 1] DbSet<Role>, DbSet<User>
│   │   ├── SmartGymDbContext.<Module>.cs      # [Person 2-5] Mỗi module tự tạo 1 file partial riêng
│   │   └── Configurations/                    # Tự động quét qua ApplyConfigurationsFromAssembly
│   │       ├── Identity/                      # RoleConfiguration, UserConfiguration
│   │       ├── Memberships/                   # [Person 2] PackageConfiguration, SubscriptionConfiguration...
│   │       ├── Catalog/                       # [Person 3] SportConfiguration, FacilityConfiguration...
│   │       └── Scheduling/                    # [Person 4-5] ClassConfiguration, ClassBookingConfiguration...
│   ├── Authentication/            # [Person 1] JwtOptions, PasswordHasher, TokenService
│   ├── Email/                     # LoggingEmailService / SmtpEmailService
│   ├── <Module>/                  # Repositories / Query readers riêng từng module (Users, Bookings, ...)
│   └── DependencyInjection.cs     # partial class DependencyInjection (AddInfrastructure)
│
├── SmartGym.Api/                  # 4. Tầng HTTP Minimal APIs, Middleware, Swagger, CORS, RBAC
│   ├── Common/                    # GlobalExceptionHandler (ProblemDetails), CurrentUserService
│   ├── Extensions/                # CorsExtensions, SwaggerExtensions, EndpointRouteExtensions
│   ├── Filters/                   # [Person 1] RoleAuthorizationFilter / RBAC Policies
│   ├── Endpoints/                 # Tách thư mục rõ theo từng mảng nghiệp vụ:
│   │   ├── System/                # HealthEndpoints (/health, /api/health/db)
│   │   ├── Auth/                  # [Person 1] AuthEndpoints
│   │   ├── Users/                 # [Person 2] UserEndpoints
│   │   ├── Memberships/           # [Person 2] PackageEndpoints, SubscriptionEndpoints
│   │   ├── Catalog/               # [Person 3] SportEndpoints, FacilityEndpoints
│   │   ├── Classes/               # [Person 4] ClassEndpoints
│   │   └── Bookings/              # [Person 5] BookingEndpoints
│   └── Program.cs                 # Composition root gọn nhẹ — hạn chế sửa trực tiếp
│
└── SmartGym.Tests/                # 5. Unit Tests & Integration Tests (xUnit)
    ├── Foundation/                # Test kiến trúc nền tảng, Role mapping & DbContext schema
    ├── Auth/                      # [Person 1]
    ├── Users/ & Memberships/      # [Person 2]
    ├── Sports/ & Facilities/      # [Person 3]
    ├── Classes/                   # [Person 4]
    └── Bookings/                  # [Person 5]
```

---

## 2. Ba Quy tắc Vàng để Không Bị Merge Conflict

### Quy tắc 1 — Thêm bảng mới vào `SmartGymDbContext` (KHÔNG sửa `SmartGymDbContext.cs` gốc)
1. Tạo file `Backend/SmartGym.Infrastructure/Persistence/SmartGymDbContext.<TenModule>.cs`:
   ```csharp
   using Microsoft.EntityFrameworkCore;
   using SmartGym.Domain.Entities;

   namespace SmartGym.Infrastructure.Persistence;

   public partial class SmartGymDbContext
   {
       public DbSet<Sport> Sports => Set<Sport>();
       public DbSet<Facility> Facilities => Set<Facility>();
   }
   ```
2. Tạo file cấu hình bảng `Backend/SmartGym.Infrastructure/Persistence/Configurations/<Module>/<Entity>Configuration.cs` kế thừa `IEntityTypeConfiguration<T>`. `SmartGymDbContext` sẽ **tự động nạp** qua `ApplyConfigurationsFromAssembly`!

### Quy tắc 2 — Đăng ký Service / Repository (DI) theo Module
`DependencyInjection` ở cả `SmartGym.Application` và `SmartGym.Infrastructure` đều là `public static partial class`. Bạn có thể tạo file riêng `DependencyInjection.<TenModule>.cs` cho phần mình phụ trách, sau đó gọi 1 dòng trong hàm gốc.

### Quy tắc 3 — Trả lỗi HTTP đồng nhất qua Exception chuẩn
Trong `Application` / `Domain`, chỉ cần ném các exception có sẵn — `GlobalExceptionHandler` ở `SmartGym.Api` sẽ tự động trả chuẩn JSON `ProblemDetails`:
- `DomainException("...")` hoặc `ArgumentException("...")` → `400 Bad Request`
- `UnauthorizedAppException("...")` → `401 Unauthorized`
- `ForbiddenException("...")` → `403 Forbidden`
- `NotFoundException("...")` → `404 Not Found`
- `ConflictException("...")` → `409 Conflict`

### Quy tắc 4 — Phân quyền RBAC cho 4 vai trò (`center_manager`, `receptionist`, `coach`, `member`)
Sử dụng các policy chuẩn trong `AuthorizationPolicies` hoặc extension `RequireRoles(...)` trên Minimal API endpoint / group (tự động trả `401` / `403` dạng `ProblemDetails`):
- Theo Policy có sẵn: `.RequireAuthorization(AuthorizationPolicies.CenterManagerOnly)` (hoặc `ReceptionistOnly`, `CoachOnly`, `MemberOnly`, `FrontDeskOrManager`, `StaffOnly`).
- Theo Endpoint Filter linh hoạt: `.RequireRoles(UserRole.CenterManager, UserRole.Receptionist)`.

---

## 3. Lệnh kiểm tra bắt buộc trước khi tạo Pull Request

```powershell
dotnet build Backend\SmartGym.slnx
dotnet test Backend\SmartGym.Tests\SmartGym.Tests.csproj
git status --short
```
