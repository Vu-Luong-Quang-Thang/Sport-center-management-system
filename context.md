# Project Context — Sports Center Management System (SCMS)

## 1. Overview
A web-based management platform for a sports/fitness center supporting four user roles, three required core flows, and three optional flows.

## 2. Tech Stack
- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4
- **Backend:** .NET 10 (`net10.0`), ASP.NET Core Web API, Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), Entity Framework Core 8 *(keep EF Core packages on 8.x; do not upgrade blindly)*, xUnit
- **Database:** PostgreSQL
- **Integrations:** VNPay / SePay (payments), Gemini API (optional AI features — Flows 5 & 6), Cloudinary (media), SMTP (email notifications), Supabase *(configured in appsettings template, if enabled)*

## 3. User Roles (RBAC)
1. **Center Manager:** Manages members, coaches, and staff; manages classes, disciplines, rooms, and schedules; assigns coaches; views member, enrollment, and revenue reports; configures membership packages, fees, and durations; manages RBAC permissions; and views audit logs.
2. **Receptionist:** Searches/views member info, registers walk-in members, manages package subscriptions/renewals and validity checks, handles center check-in, assists with class booking/cancellation, records payments and prints/exports invoices, and logs member support requests.
3. **Coach:** Views assigned teaching schedules and class rosters, reviews member profiles and goals, creates individual/class workout plans, records workout results, evaluates progress with feedback, takes class attendance, sends homework/notifications, and *(optional)* uses AI to recommend exercises based on member goals, level, and history.
4. **Member:** Registers/updates profile, subscribes/renews packages, views/books/cancels classes, tracks personal schedules, attendance history, workout plans, results, and coach feedback, receives schedule/membership notifications, and *(optional)* asks the AI Assistant about schedules, exercises, or center services.

## 4. Business Flows
### Required Flows
- **Flow 1 — User & Membership Management (required):** Account registration, authentication, RBAC, profile management, walk-in/online membership package subscription, renewal, and active-status tracking.
- **Flow 2 — Class Booking & Schedule Management (required):** Class, discipline, room, and schedule setup; coach assignment; and member/receptionist class booking and cancellation with capacity and active-membership validation.
- **Flow 3 — Payment & Report Management (required):** Online (`VNPay` / `SePay`) and front-desk payment recording, webhook/callback verification, invoice/receipt export, member/enrollment/revenue reporting, and audit logs.

### Optional Flows
- **Flow 4 — Training & Attendance Management (optional):** Front-desk check-in, class attendance tracking, individual/class workout plans, session result recording, progress evaluation/feedback, and coach homework/notifications.
- **Flow 5 — AI Workout Recommendation (optional):** Gemini-powered exercise recommendations for coaches based on member goals, skill level, and training history.
- **Flow 6 — AI Assistant (optional):** Gemini-powered Q&A assistant for members about workout schedules, exercises, and center services.

## 5. Engineering & Security Rules
- Always enforce role permissions (RBAC) and input validation on Backend APIs, not just Frontend UI.
- Never commit `.env`, `Frontend/.env`, `appsettings.Development.json`, `secrets.json`, or real API keys; use `templates/Frontend.env.example`, `templates/appsettings.Development.example.json`, and `.NET User Secrets` locally.
- Every Pull Request must link to an issue (`Closes #<issue-number>`) and pass applicable build/test checks (`dotnet build`, `dotnet test`, `npm run build`) before merge.
