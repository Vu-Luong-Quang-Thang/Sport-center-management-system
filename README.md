# Sport Center Management System

Dự án quản lý trung tâm thể thao của nhóm SWP391.

## Công nghệ

- Frontend: React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4
- Backend: ASP.NET Core trên .NET 10, C#, Entity Framework Core 8
- Kiến trúc backend: Clean Architecture
- Database: PostgreSQL
- Kiểm thử backend: xUnit
- Một số tích hợp: VNPay, SePay, SMTP, Cloudinary, Supabase và Gemini

## Chuẩn bị môi trường

Xem [docs/SETUP.md](docs/SETUP.md) để chuẩn bị công cụ và cấu hình môi trường local.

Các mẫu cấu hình an toàn được đặt tại:

- `templates/Frontend.env.example`
- `templates/appsettings.Development.example.json`

Không điền secret thật vào file được Git theo dõi. Backend local nên dùng .NET User Secrets hoặc biến môi trường.

## Quy trình đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md). Không push trực tiếp secret, file `.env`, database dump hoặc cấu hình production.

