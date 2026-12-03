# Project Context — Sports Center Management System (SCMS)

## 1. Overview
A web-based management platform for a sports/fitness center supporting four user roles and four core operational flows (scoped for the 3-week block).

## 2. Tech Stack
- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4
- **Backend:** .NET 10 (`net10.0`), ASP.NET Core Web API, Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), Entity Framework Core 8 *(keep EF Core packages on 8.x; do not upgrade blindly)*, xUnit
- **Database:** PostgreSQL
- **Integrations:** VNPay (payments), Gemini API (AI Assistant), Cloudinary (media), SMTP (email notifications), Supabase *(configured in appsettings template, if enabled)*

## 3. User Roles (RBAC)
1. **Center Manager:** Manages branches/facilities, classes, staff/coach assignments, membership packages, revenue reports, audit logs, and system configurations.
2. **Receptionist:** Handles member check-in, walk-in registrations, class booking support, package renewals, and front-desk payment confirmation.
3. **Coach:** Manages assigned training schedules, class attendance, workout plans, member progress evaluations, and uses AI Assistant for workout suggestions.
4. **Member:** Views schedules, registers/cancels classes, tracks membership and workout progress, makes online payments, and uses AI Assistant for training guidance.

## 4. Core Business Flows
- **Flow 1 — User & Membership Management:** Registration, authentication, role-based access control (RBAC), profile management, and membership package subscription/renewal.
- **Flow 2 — Class & Schedule Management:** Class creation, room and coach assignment, schedule management, and member booking/cancellation with capacity and active-membership validation.
- **Flow 3 — Training & Attendance:** Front-desk member check-in, class attendance tracking, workout plan assignment, coach progress feedback, and Gemini AI Assistant guidance.
- **Flow 4 — Payment & Reporting:** Online (VNPay) and front-desk payment processing, callback verification, receipt/invoice handling, transaction history, and revenue/audit reporting.

## 5. Engineering & Security Rules
- Always enforce role permissions (RBAC) and input validation on Backend APIs, not just Frontend UI.
- Never commit `.env`, `Frontend/.env`, `appsettings.Development.json`, `secrets.json`, or real API keys; use `templates/Frontend.env.example`, `templates/appsettings.Development.example.json`, and `.NET User Secrets` locally.
- Every Pull Request must link to an issue (`Closes #<issue-number>`) and pass applicable build/test checks (`dotnet build`, `dotnet test`, `npm run build`) before merge.
