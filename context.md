# Project Context — Sports Center Management System (SCMS)

## 1. Overview
A web-based management platform for a sports/fitness center supporting four user roles and four agreed business flows.

## 2. Tech Stack
- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4
- **Backend:** .NET 10 (`net10.0`), ASP.NET Core Web API, Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), Entity Framework Core 8 *(keep EF Core packages on 8.x; do not upgrade blindly)*, xUnit
- **Database:** PostgreSQL
- **Integrations:** VNPay / SePay (payments), Cloudinary (media), SMTP (email notifications), Supabase *(if enabled for project infrastructure)*

## 3. User Roles (RBAC)
1. **Center Manager:** Manages members, coaches, receptionists, facilities, sports, rooms, classes, schedules, coach assignments, membership packages, fees, access permissions, revenue reports, and important audit history.
2. **Receptionist:** Searches and registers members at the front desk, manages membership subscriptions and renewals, checks membership validity, supports class booking/cancellation, checks members in, records payments and invoices, and receives support requests.
3. **Coach:** Views assigned schedules and class rosters, reviews member goals, creates individual or class workout plans, records training results, evaluates progress, marks attendance, and sends notices or homework to members.
4. **Member:** Registers and maintains a profile, subscribes to or renews membership packages, browses class schedules, books or cancels classes, views personal schedules and coach information, and reviews attendance, workout plans, results, feedback, and notifications.

## 4. Core Business Flows
- **Flow 1 — User & Membership Management:** Registration, authentication, role-based access control, profile management, and membership package subscription/renewal.
- **Flow 2 — Class Booking & Schedule Management:** Class, sport, room, and schedule management; coach assignment; and member booking/cancellation with capacity and active-membership validation.
- **Flow 3 — Payment & Reporting:** Online/front-desk payment processing, payment webhook/callback verification, invoice/receipt handling, transaction history, and operational/revenue reporting.
- **Flow 4 — Training & Attendance Management:** Member check-in, class attendance, workout plan assignment, training result recording, coach feedback, progress tracking, and member notifications/homework.

## 5. Scope Boundaries
- The team will implement Flow 1 through Flow 4 above.
- **Flow 5 — AI Workout Recommendation** and **Flow 6 — AI Assistant** are explicitly out of scope.
- Do not add AI workout recommendation or AI assistant features unless the team later reviews and approves a scope change.

## 6. Engineering & Security Rules
- Always enforce role permissions (RBAC) and input validation on Backend APIs, not just Frontend UI.
- Never commit `.env`, `Frontend/.env`, `appsettings.Development.json`, `secrets.json`, or real API keys; use `templates/Frontend.env.example`, `templates/appsettings.Development.example.json`, and `.NET User Secrets` locally.
- Every Pull Request must link to an issue (`Closes #<issue-number>`) and pass applicable build/test checks (`dotnet build`, `dotnet test`, `npm run build`) before merge.

## 7. Post-Demo P0 Schema & Contract Alignment
Following the post-demo review (`REVIEW_MODIFICATION_PLAN.docx` & `Phan_cong_5_thanh_vien_sua_SCMS.md`), the shared P0 foundation extends the 29-table baseline without breaking existing flows:
- **Catalog & Rooms (Flow 2):** Added `public.facility_sports`, `public.rooms` (`facility_id`, nullable `sport_id`, `name`, `max_capacity > 0`, `room_type`, `status`), and `public.room_sports`; bound each coach to one facility (`coaches.facility_id`) while retaining multi-sport qualifications (`coach_sports`); added private-class capability flags (`sports.supports_private_class`, `sports.requires_private_class`).
- **Scheduling (Flow 2):** Added `classes.room_id`, `series_id`, `session_number`, and `class_type` (`group` | `private`) while keeping legacy `classes.room` synchronized automatically via PostgreSQL triggers (`trg_classes_sync_room_name`, `trg_rooms_sync_classes_room_name`).
- **Packages, Subscriptions & Invoices (Flow 1 & 3):** Added `packages.tier_rank`, `facility_scope` (`single_facility` | `all_facilities`), and `class_discount_pct`; added `subscriptions.quantity`, `change_type` (`new` | `renew` | `upgrade` | `downgrade`), `previous_subscription_id`, and `credit_applied`; added `invoices.invoice_type` and `invoice_items.description`.
- **Standardized Options:** Canonical whitelists for `TrainingGoals`, `TrainingLevels`, `ClassTypes`, `RoomTypes`, `PackageFacilityScopes`, `SubscriptionChangeTypes`, and `InvoiceTypes` live in `SmartGym.Domain/Constants/TrainingOptions.cs`.
- **P1 Deferral:** `expenses`, `refunds`, `class_series`, and `classes.price` / `class_fee` are intentionally deferred to P1 after all P0 items are verified.
