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

## Feature Folder Ownership (Zero-Conflict Parallel Work)
Each member owns one folder under `Frontend/src/features/`. All module routes in `AppRouter.tsx` use wildcard paths (`/*`), so each track can define nested `<Routes>` inside its own folder without editing `AppRouter.tsx`:

| Track | Owner | Issue | Folder | Base Routes |
|---|---|---|---|---|
| 1 | Tú (`LuTu2004`) | `#12` | `src/features/auth/` | `/`, `/login`, `/register`, `/forgot-password`, `/verify-email`, `/change-password`, `/dashboard/*` |
| 2 | Huy (`HuyLe002`) | `#15` | `src/features/memberships/` | `/memberships/*`, `/front-desk/*`, `/users/*` |
| 3 | Trí (`TriLee2021`) | `#20` | `src/features/catalog/` | `/catalog/*` |
| 4 | Đạt (`thanhdat7410`) | `#23` | `src/features/scheduling/` | `/scheduling/*` |
| 5 | Thắng (`Vu-Luong-Quang-Thang`) | `#26` | `src/features/enrollment/` | `/bookings/*` |

## Extending to Flow 3 & Flow 4
1. Add new feature folders under `src/features/` (e.g., `payments/`, `reports/`, `attendance/`, `training/`).
2. Register sidebar entries and route access rules in one place: `src/config/navigation.ts`.
3. Add wildcard module routes (`path="/payments/*"`, etc.) inside `src/routes/AppRouter.tsx`.

## Conventions
1. Always use `apiClient` from `@/lib/apiClient` instead of raw `fetch` so JWT headers, 401 handling, and `ProblemDetails` errors stay consistent.
2. Always use `USER_ROLES` / `useAuth()` from `@/lib/roles` and `@/features/auth` for UI gating; Backend RBAC remains the source of truth.
3. Never commit `Frontend/.env` or secrets. Run `npm run typecheck && npm run build` before opening a PR.
