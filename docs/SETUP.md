# Thiết lập môi trường phát triển

## 1. Công cụ cần cài

- Git
- .NET SDK 10.x
- Node.js 20.19+ hoặc 22.12+ và npm
- PostgreSQL 15 hoặc mới hơn
- Công cụ EF Core CLI tương thích với Entity Framework Core 8
- Visual Studio 2022, Rider hoặc VS Code (tùy chọn)

Kiểm tra môi trường:

```powershell
git --version
dotnet --info
node --version
npm --version
psql --version
dotnet ef --version
```

Cài EF Core CLI nếu máy chưa có:

```powershell
dotnet tool install --global dotnet-ef --version 8.*
```

Lưu ý: backend hiện target `net10.0` nhưng các package Entity Framework Core đang ở nhánh 8.x. Không tự nâng package trước khi build và test đầy đủ.

## 2. Cấu hình backend local

Backend đọc connection string từ `ConnectionStrings:DefaultConnection`. Sao chép template vào file local đã được Git ignore, rồi thay `ENTER_DATABASE_PASSWORD_LOCALLY` bằng database password trong Supabase Dashboard. File thật không được commit. `Jwt:Secret` cũng cần là khóa riêng của môi trường local, tối thiểu 32 ký tự.

Template đã điền direct database host, username, port và database name của project. Direct connection phù hợp nếu máy có IPv6 hoặc project bật IPv4 add-on. Nếu máy chỉ có IPv4, mở **Connect** trong Dashboard, chọn **Session pooler**, rồi thay host, port và username theo đúng giá trị Dashboard cấp. Không dùng `anon` key hoặc `service_role` key làm mật khẩu PostgreSQL.

Tạo file local từ mẫu:

```powershell
Copy-Item templates\appsettings.Development.example.json Backend\SmartGym.Api\appsettings.Development.json
notepad Backend\SmartGym.Api\appsettings.Development.json
dotnet user-secrets set "Jwt:Secret" "<LOCAL_RANDOM_SECRET_AT_LEAST_32_CHARACTERS>" --project Backend\SmartGym.Api
```

Khuyến nghị chuyển connection string khỏi file local sang .NET User Secrets sau khi kết nối được. Không gửi mật khẩu vào chat và không chạy `dotnet user-secrets list` khi chia sẻ màn hình hoặc gửi log vì lệnh đó in giá trị secret.

Các dịch vụ ngoài có thể để trống nếu luồng kiểm thử không dùng đến.

### Bật gửi email OTP qua SMTP

Backend dùng adapter ghi log khi chưa khai báo SMTP. Để gửi OTP thật cho xác minh email/đặt mật khẩu, cấu hình SMTP của nhà cung cấp bằng .NET User Secrets; không điền mật khẩu SMTP vào file JSON được commit:

```powershell
dotnet user-secrets set "Smtp:Host" "<SMTP_HOST>" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:Port" "587" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:User" "<SMTP_USERNAME>" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:Password" "<SMTP_PASSWORD_OR_APP_PASSWORD>" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:From" "<VERIFIED_SENDER_EMAIL>" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:FromName" "Sport Center Support" --project Backend\SmartGym.Api
dotnet user-secrets set "Smtp:EnableSsl" "true" --project Backend\SmartGym.Api
```

Nếu `Smtp:Host` chưa được cấu hình và không có cấu hình SMTP nào khác, ứng dụng tiếp tục dùng adapter ghi log để không chặn các luồng local/test. Nếu cấu hình SMTP dở dang hoặc máy chủ từ chối gửi, API trả lỗi thay vì báo gửi thành công giả.

### Bật đăng nhập bằng Google

Đăng nhập/đăng ký Google dùng ID token do Frontend nhận từ Google Identity Services. Backend xác minh chữ ký, thời hạn và audience của token theo `Google:ClientId`. `POST /api/auth/google` chỉ đăng nhập tài khoản đã tồn tại, đang hoạt động với email Google đã xác minh. `POST /api/auth/google/register` chỉ tạo tài khoản Member mới; email đã có tài khoản bị từ chối để tránh tạo trùng. Tài khoản tạo bằng Google không có mật khẩu cục bộ (`PasswordHash = null`); nếu muốn đăng nhập bằng email/mật khẩu, member có thể dùng luồng Forgot/Reset Password để đặt mật khẩu lần đầu.

Tạo OAuth 2.0 Web client trong Google Cloud Console, cấu hình các origin của Frontend trong phần Authorized JavaScript origins, rồi lưu Client ID local bằng .NET User Secrets:

```powershell
dotnet user-secrets set "Google:ClientId" "<GOOGLE_WEB_CLIENT_ID>" --project Backend\SmartGym.Api
```

Client ID không phải mật khẩu; không cần Google client secret cho luồng gửi ID token này. Không ghi ID token vào log. Frontend gửi token tới `POST /api/auth/google` để đăng nhập hoặc `POST /api/auth/google/register` để đăng ký Member, cùng JSON `{ "credential": "<GOOGLE_ID_TOKEN>" }`; API trả `AuthResponse` chứa JWT nội bộ. Nếu Client ID chưa cấu hình, endpoint trả `503`; token sai, hết hạn, sai audience hoặc email chưa xác minh sẽ bị từ chối.

## 3. Chuẩn bị database

Khi dùng Supabase theo Phương án A, database/schema đã được quản lý trong project Supabase. Chỉ kiểm tra khả năng kết nối trước; không chạy lệnh migration hoặc thay đổi schema trên database dùng chung nếu chưa review migration và được nhóm thống nhất.

Kiểm tra kết nối không ghi dữ liệu:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project Backend\SmartGym.Api --launch-profile http
```

Mở terminal khác và gọi endpoint chỉ đọc:

```powershell
Invoke-RestMethod http://localhost:5000/api/health/db
```

Kết quả `status = healthy` và `database = connected` xác nhận API mở được kết nối PostgreSQL; nó không kiểm tra toàn bộ mapping/cột hoặc nghiệp vụ. Không dùng database production cho test ghi dữ liệu.

## 4. Chạy backend

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --project backend\SmartGym.Api
```

API dự kiến chạy tại `http://localhost:5000`; xác nhận lại URL được in ra trên terminal. Swagger dự kiến ở `/swagger`.

## 5. Chạy frontend

Chuẩn bị cấu hình và chạy frontend:

```powershell
Copy-Item templates\Frontend.env.example Frontend\.env
Set-Location Frontend
npm ci
npm run dev
```

Frontend dự kiến chạy tại `http://localhost:5173` và kết nối API local tại `http://localhost:5000`.

## 6. Build và test trước khi tạo pull request

```powershell
dotnet build backend\SmartGym.slnx
dotnet test backend\SmartGym.Tests\SmartGym.Tests.csproj
Set-Location Frontend
npm ci
npm run build
```

## 7. Quy tắc bảo mật cấu hình

- Không commit `.env`, `appsettings.Development.json`, password, API key, private key hoặc connection string thật.
- Dùng credential riêng cho local, staging và production.
- Nếu một secret bị commit nhầm, phải thu hồi/cấp lại ngay; chỉ xóa khỏi commit mới là chưa đủ.

