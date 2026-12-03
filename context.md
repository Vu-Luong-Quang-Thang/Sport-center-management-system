# Project Context — Sports Center Management System (SCMS)

## 1. Overview
A web-based management platform for a sports/fitness center supporting four user roles and three core operational flows.

## 2. Tech Stack
- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4
- **Backend:** .NET 10 (`net10.0`), ASP.NET Core Web API, Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), Entity Framework Core 8 *(keep EF Core packages on 8.x; do not upgrade blindly)*, xUnit
- **Database:** PostgreSQL
- **Integrations:** VNPay / SePay (payments), Gemini API (AI features), Cloudinary (media), SMTP (email notifications)

## 3. User Roles (RBAC)
1. **Center Manager:** Manages branches/facilities, staff, membership packages, revenue reports, and system configurations.
2. **Receptionist:** Handles member check-in, walk-in registrations, package renewals, and front-desk payment confirmation.
3. **Coach:** Manages assigned training schedules, class attendance, and member workout progress.
4. **Member:** Views schedules, registers/cancels classes, tracks membership status, and makes online payments.

## 4. Core Business Flows
- **Flow 1 — User & Membership Management:** Registration, authentication, role-based access control, profile management, and membership package subscription/renewal.
- **Flow 2 — Class & Schedule Management:** Class creation, coach assignment, member booking/cancellation with capacity and active-membership validation, and attendance tracking.
- **Flow 3 — Payment & Reporting:** Online/front-desk payment processing, payment webhook/callback verification, transaction history, and revenue reporting.

## 5. Engineering & Security Rules
- Always enforce role permissions (RBAC) and input validation on Backend APIs, not just Frontend UI.
- Never commit `.env`, `Frontend/.env`, `appsettings.Development.json`, `secrets.json`, or real API keys; use `templates/Frontend.env.example`, `templates/appsettings.Development.example.json`, and `.NET User Secrets` locally.
- Every Pull Request must link to an issue (`Closes #<issue-number>`) and pass applicable build/test checks (`dotnet build`, `dotnet test`, `npm run build`) before merge.
