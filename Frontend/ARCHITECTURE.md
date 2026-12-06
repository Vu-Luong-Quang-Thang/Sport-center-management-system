# Frontend Architecture Guide (SmartGym SCMS)

## Tech Stack
- **React 19** + **TypeScript 5.7** + **Vite 8** + **Tailwind CSS 4** + **React Router 7** + **Lucide Icons**
- Shared API client: `@/lib/apiClient` (`VITE_LOCAL_API_URL`, automatic `Authorization: Bearer <token>`, array query params, `getBlob()` for report/invoice exports, RFC 7807 `ProblemDetails` parsing via `ApiError`).
- Shared auth state: `useAuth()` from `@/features/auth` exposes `user`, `role`, `coachId` (decoded from JWT `coach_id` claim), `accessToken`, `isAuthenticated`, `login`, `register`, `logout`, `refreshUser`, with automatic multi-tab session sync.

## Local Setup
```bash
cd Frontend
cp .env.example .env
npm ci
npm run dev
```
Default URLs:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000` (CORS pre-configured in `Backend/SmartGym.Api/Extensions/CorsExtensions.cs`)

## Directory Structure (Feature-Sliced & Scalable for Flow 1–4)
```text
Frontend/src/
├── components/
│   ├── layout/          # AppLayout.tsx (shared sidebar + topbar shell)
│   └── ui/              # AlertBanner, LoadingScreen, ModulePlaceholderPage, shared UI atoms
├── config/
│   └── navigation.ts    # Single source of truth for Sidebar items & route-role access rules
├── lib/                 # apiClient.ts, env.ts, jwt.ts, roles.ts, storage.ts
├── pages/               # Non-feature top-level pages (HomePage.tsx, UnauthorizedPage.tsx)
├── routes/              # AppRouter.tsx, ProtectedRoute.tsx, GuestOnlyRoute.tsx
└── features/            # 1 business domain = 1 folder (api/, components/, pages/, types/, index.ts)
    ├── auth/            # Track 1 (Tú #12): Login, Register, Forgot/Reset Password, Verify Email, Change Password
    ├── dashboard/       # Role-specific overview dashboards (Manager, Receptionist, Coach, Member)
    ├── memberships/     # Flow 1 · Track 2 (Huy #15): Users, Coaches, Packages, Subscriptions, Front-desk
    ├── catalog/         # Flow 2 · Track 3 (Trí #20): Sports, Facilities, Coach-Sport & Pricing
    ├── scheduling/      # Flow 2 · Track 4 (Đạt #23): Class CRUD, Schedule Preview, Proposals & Approval
    ├── enrollment/      # Flow 2 · Track 5 (Thắng #26): Booking, Waitlist & Role Calendar
    ├── payments/        # Flow 3A (reserved): Invoices & Payment confirmation
    ├── reports/         # Flow 3B (reserved): Revenue Reports, Audit Logs & Support Tickets
    ├── attendance/      # Flow 4A/4B (reserved): Check-in Logs, Class Attendance & Coach Assessments
    └── training/        # Flow 4C (reserved): Workout Plans, Body Metrics, Homework & Notifications
```

## Feature Ownership & Zero-Conflict Rules
All module routes in `AppRouter.tsx` use wildcard paths (`/*`), so each teammate can build unlimited nested `<Routes>` inside their own `src/features/<domain>/pages/` without editing `AppRouter.tsx`:

| Flow | Folder | Owner / Issue | Base Routes |
|---|---|---|---|
| Core | `src/features/auth/`, `src/features/dashboard/`, `src/pages/` | Tú (`LuTu2004`, `#12`) | `/`, `/login`, `/register`, `/forgot-password`, `/verify-email`, `/change-password`, `/dashboard/*` |
| Flow 1 | `src/features/memberships/` | Huy (`HuyLe002`, `#15`) | `/memberships/*`, `/front-desk/*`, `/users/*` |
| Flow 2 | `src/features/catalog/` | Trí (`TriLee2021`, `#20`) | `/catalog/*` |
| Flow 2 | `src/features/scheduling/` | Đạt (`thanhdat7410`, `#23`) | `/scheduling/*` |
| Flow 2 | `src/features/enrollment/` | Thắng (`Vu-Luong-Quang-Thang`, `#26`) | `/bookings/*` |
| Flow 3 | `src/features/payments/`, `src/features/reports/` | Sprint 2 | Register in `src/config/navigation.ts` + `AppRouter.tsx` |
| Flow 4 | `src/features/attendance/`, `src/features/training/` | Sprint 2 | Register in `src/config/navigation.ts` + `AppRouter.tsx` |

## Conventions
1. Keep each feature self-contained with `api/`, `components/`, `pages/`, `types/`, and export only public page/hook entrypoints from `index.ts`.
2. Always use `apiClient` from `@/lib/apiClient` instead of raw `fetch`.
3. Always use `USER_ROLES` / `useAuth()` from `@/lib/roles` and `@/features/auth` for UI gating; Backend RBAC remains the source of truth.
4. Never commit `Frontend/.env` or secrets. Run `npm run typecheck && npm run build` before opening a PR.
