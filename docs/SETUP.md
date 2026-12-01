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

Sao chép file cấu hình mẫu:

```powershell
Copy-Item templates\appsettings.Development.example.json backend\SmartGym.Api\appsettings.Development.json
```

File development được ignore khỏi Git. Khuyến nghị lưu credential bằng .NET User Secrets:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=smartgym;Username=postgres;Password=<LOCAL_PASSWORD>" --project backend\SmartGym.Api
dotnet user-secrets set "Jwt:Secret" "<A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS>" --project backend\SmartGym.Api
dotnet user-secrets set "Smtp:Password" "<SMTP_PASSWORD>" --project backend\SmartGym.Api
dotnet user-secrets set "Cloudinary:ApiSecret" "<CLOUDINARY_API_SECRET>" --project backend\SmartGym.Api
dotnet user-secrets set "Gemini:ApiKey" "<GEMINI_API_KEY>" --project backend\SmartGym.Api
dotnet user-secrets set "SePay:ApiToken" "<SEPAY_API_TOKEN>" --project backend\SmartGym.Api
```

Các dịch vụ bên ngoài có thể để trống trong giai đoạn chạy local nếu luồng đang kiểm thử không sử dụng chúng.

## 3. Chuẩn bị database

Tạo database local, sau đó cập nhật schema từ thư mục gốc:

```powershell
dotnet restore backend\SmartGym.slnx
dotnet ef database update --project backend\SmartGym.Infrastructure --startup-project backend\SmartGym.Api
```

Không dùng database production cho phát triển hoặc test local.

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

