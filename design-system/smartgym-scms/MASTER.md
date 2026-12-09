# SmartGym SCMS — Design System Master Blueprint

> **Single Source of Truth for AI Skills & Frontend Team**
> Read this file before creating, redesigning, or auditing any Frontend page or component in `Frontend/src/`.
> Works alongside the installed project skills in `.agents/skills/`:
> - `frontend-design` — visual craft, anti-AI-slop aesthetic direction, intentional typography & copywriting
> - `ui-ux-pro-max` — structured layout, palette, UX heuristics, chart & component patterns
> - `web-design-guidelines` — WCAG accessibility, focus states, keyboard nav, semantic HTML audit
> - `vercel-react-best-practices` — React 19 performance, waterfall prevention, clean re-render discipline

---

## 1. Visual Identity & Aesthetic Direction

- **Product Persona:** **SmartGym SCMS** — Modern Vietnamese Sports & Fitness Center Management SaaS serving 4 distinct operational roles (`Center Manager`, `Receptionist`, `Coach`, `Member`).
- **Aesthetic Mode:** **Light-First Executive Operations SaaS** (inspired by [`satnaing/shadcn-admin`](https://github.com/satnaing/shadcn-admin) SaaS polish + `Sport_Center-main` Sports Center domain warmth).
  - High contrast, crisp white data surfaces over subtle cool-slate canvas (`#f8fafc`), anchored by a grounded deep-slate navigation sidebar (`#0f172a` / `slate-950`) and disciplined **Emerald** (`#059669` / `#047857`) brand accents.
  - **Public Landing (`HomePage`) & Auth Pages:** Persuade mode — energetic sports imagery, clean pricing cards, confident typography, single clear CTA.
  - **Authenticated Portals (Dashboards, Catalog, Scheduling, Bookings, Payments, Reports, Flow 4):** Operate mode — scanability, dense yet breathable visual hierarchy, crisp borders (`1px solid #e2e8f0`), tabular numerals (`tabular-nums`) for all financial & KPI figures, zero decorative clutter.

---

## 2. Design Tokens (Tailwind CSS v4)

### 2.1 Color Palette

| Role | Token / Tailwind Class | Hex | Usage |
|---|---|---|---|
| **Brand Primary** | `emerald-600` | `#059669` | Primary CTA buttons, active sidebar pill, key chart series, active tab indicator |
| **Brand Primary Hover** | `emerald-700` | `#047857` | Primary button hover, accessible text links on light surface (WCAG AA ≥ 4.5:1) |
| **Brand Soft Surface** | `emerald-50` / `emerald-100` | `#ecfdf5` / `#d1fae5` | Positive KPI pills, active membership badges, subtle icon backgrounds |
| **Sidebar Canvas** | `slate-950` / `#0f172a` | `#0f172a` | Persistent left navigation rail with `#1e293b` borders & `#cbd5e1` inactive labels |
| **App Canvas** | `slate-50` | `#f8fafc` | Main workspace background behind cards |
| **Card Surface** | `white` | `#ffffff` | KPI cards, tables, charts, forms, modals (`border-slate-200`) |
| **Muted Surface** | `slate-100` | `#f1f5f9` | Table headers, secondary buttons, filter chips, skeleton placeholders |
| **Text Primary** | `slate-900` | `#0f172a` | Page headings, KPI values, table primary values |
| **Text Secondary** | `slate-600` | `#475569` | Body copy, subtitles, secondary metadata |
| **Text Muted** | `slate-500` | `#64748b` | Captions, table column labels, helper text (minimum contrast on white) |
| **Border Default** | `slate-200` | `#e2e8f0` | Card frames, dividers, input borders |
| **Semantic Success** | `emerald-700` on `emerald-50` | `#047857` | Paid, Active, Confirmed, Checked-in, Approved |
| **Semantic Warning** | `amber-700` on `amber-50` | `#b45309` | Pending, Waitlisted, Expiring soon, Draft |
| **Semantic Danger** | `rose-700` on `rose-50` | `#be123c` | Failed, Cancelled, Overdue, Rejected, Delete actions |
| **Semantic Info** | `sky-700` on `sky-50` | `#0369a1` | Bank transfer / VNPay channel, Coach role tag, Info notices |

> **Color Rule:** Never put light emerald (`emerald-400`) text directly on white backgrounds (fails contrast). Never mix unrelated neon/purple/rainbow gradients into operational dashboards.

### 2.2 Typography (Vietnamese-First)

- **Headings & KPI Display:** `'Plus Jakarta Sans', 'Inter', system-ui, sans-serif` (load `subset=vietnamese` in `Frontend/index.html` alongside `Inter`).
- **Body, Tables & Forms:** `'Inter', system-ui, sans-serif` with `tabular-nums` on every price (`VND`), count, date, percentage, and invoice number.
- **Scale:**
  - **Page Title (`h1`):** `text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900` (24–30px)
  - **Page Subtitle:** `text-sm text-slate-500 mt-1` (14px)
  - **Section Heading (`h2`):** `text-base sm:text-lg font-bold text-slate-900` (16–18px)
  - **KPI Number:** `text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums`
  - **Card / Table Header Label:** `text-xs font-semibold tracking-wide text-slate-500` (avoid harsh all-caps eyebrows above every heading)
  - **Body & Table Cell:** `text-sm text-slate-700 leading-relaxed` (14px)
  - **Micro Metadata / Timestamp:** `text-xs text-slate-500` (12px — never go below `11px` for readable labels)

### 2.3 Spacing, Radius & Elevation

- **Layout Container:** `mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8`
- **Vertical Section Rhythm:** `space-y-6` between page bands (header → KPIs → filter bar → main grid/table).
- **Card Radius & Border:** `rounded-2xl border border-slate-200/90 bg-white` for primary surfaces; `rounded-xl` for nested panels, buttons, inputs, and sidebar items; `rounded-full` for status pills and avatars.
- **Elevation (Subtle, Not Heavy):**
  - Default cards: `shadow-[0_1px_3px_rgba(15,23,42,0.04),0_6px_16px_rgba(15,23,42,0.04)]`
  - Hover interactive cards: `hover:border-emerald-300 hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition-all duration-200`
  - Modals / Slide-overs: `shadow-2xl ring-1 ring-slate-900/5`

---

## 3. Page & Layout Anatomy (Standard Operational Blueprint)

Every authenticated feature page should follow this predictable 5-zone cadence:

1. **Editorial Page Header (Clean Light Surface — NO Dark Hero Banners Inside App Shell):**
   - Left: Clear `h1` Vietnamese title + 1-line operational subtitle (domain language only).
   - Right: At most 1 Primary CTA (`bg-emerald-600 hover:bg-emerald-700 text-white`) + optional Secondary Action (`border-slate-200 bg-white text-slate-700`, e.g., Refresh / Export PDF / Export Excel).
2. **KPI Summary Strip (When Applicable):**
   - Responsive grid: `grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4`.
   - Each card has: top label + subtle icon badge, bold `tabular-nums` primary metric, and concise comparison/status footer (never fake `%` growth if Backend doesn't provide it!).
3. **Underline Navigation Tabs (For Multi-View Modules):**
   - Clean horizontal tab bar (`border-b border-slate-200`) with `border-b-2 border-emerald-600 text-emerald-700 font-semibold` active state instead of chunky pill walls.
4. **Compact Filter & Search Toolbar:**
   - Single cohesive horizontal bar (`flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5`) with search input, date-range / dropdown selectors, and a clear `"Đặt lại"` button when filters are active.
5. **Primary Content Zone (Charts / Data Table / Calendar / Card Grid):**
   - **Tables:** Always wrap in `overflow-x-auto`, sticky or subtle `bg-slate-50/80` header row, `divide-y divide-slate-100`, right-aligned numeric columns (`text-right tabular-nums`), row hover `hover:bg-slate-50/80`, and clean footer pagination (`Hiển thị X–Y / Z mục`).
   - **Charts:** Clean SVG or lightweight chart library (`recharts` if added by team), clear Vietnamese axis labels, interactive hover tooltips, accessible color contrast, and explicit empty state when all values are `0`.
   - **Forms & Create/Edit Flows:** Prefer structured modals or slide-over drawers with explicit `<label htmlFor>`, inline field validation errors directly under inputs, disabled submit state with spinner during API calls, and immediate feedback banner/toast on success.

---

## 4. State Handling & Engineering Quality Floor

Every page MUST handle all 5 runtime states cleanly:

1. **Loading State:** Use structured skeleton placeholders (`animate-pulse bg-slate-200/70 rounded-lg`) matching card/table geometry instead of plain `"Đang tải..."` text dumps.
2. **Empty State:** Centered icon badge + clear Vietnamese explanation + actionable button (e.g., `"Xóa bộ lọc"` or `"Tạo lớp học đầu tiên"`).
3. **Error State:** Reuse `ApiProblemAlert` / `AlertBanner` with actionable retry button (`"Thử lại"`) — never swallow API errors silently and never display raw stack traces or HTTP debug dumps.
4. **403 / Unauthorized Role State:** Friendly Vietnamese permission notice (never leave broken buttons that trigger unexpected 403 crashes).
5. **Async Race-Condition & Lifecycle Safety:**
   - Always route API calls through `src/lib/apiClient.ts` (never hardcode `localhost` or raw `fetch` without auth interceptors).
   - Cancel stale requests on filter/tab/entity switches using `AbortController` + a request sequence ref (`requestIdRef`).
   - Never fabricate or hardcode fake dashboard numbers, fake revenue trends, or fake growth percentages that do not exist in Backend API responses.

---

## 5. Strict Anti-Patterns (Fix Immediately When Spotted)

The team & AI skills MUST eliminate these common flaws across existing and new pages:

- **NO internal developer / course jargon on UI:** Never display `"Flow 1–4 · SCMS"`, `"Flow 1"`, `"Flow 2"`, `"Flow 3"`, `"Staff API"`, `"DB table packages"`, `"Swagger"`, `"localhost:5000"`, or endpoint URLs (`/api/...`) to end users.
  - *Concrete fix target in current repo:* Remove the `"Flow 1–4 · SCMS"` badge in `Frontend/src/components/layout/AppLayout.tsx` and replace it with a clean operational status or current date / quick role shortcut.
- **NO heavy dark blurred hero banners inside inner operational dashboards:** Remove generic `hero-bg.jpg` dark overlays from `RoleDashboardPage` and replace them with real role-specific KPI cards, live schedule/payment widgets, and quick-action tiles modeled on `Sport_Center-main`'s `OverviewPage` + `shadcn-admin`.
- **NO generic AI clichés:** Avoid tracked-out ALL-CAPS eyebrows above every card, decorative gradient washes on plain forms, emojis as UI icons (always use `lucide-react`), or `"→"` arrows glued onto every button label.
- **NO broken accessibility:** Every icon-only button requires `aria-label`; modals require Escape-key close + backdrop click; keyboard `focus-visible:ring-2 focus-visible:ring-emerald-500` must remain visible on all interactive elements.
- **NO hardcoded English leftovers:** Keep all user-facing copy in natural, concise Vietnamese (currency formatted via `Intl.NumberFormat('vi-VN')` + `₫`, dates as `dd/MM/yyyy` or `HH:mm dd/MM/yyyy`).

---

## 6. Reference Templates Mapped to SmartGym SCMS Backend APIs

Use these proven open-source layouts as structural inspiration while binding 100% to SmartGym's real `.NET 10` APIs:

| Reference Pattern | Source Inspiration | SmartGym SCMS Module / Route | Real Backend APIs |
|---|---|---|---|
| **App Shell & Role Sidebar** | `satnaing/shadcn-admin` + `Sport_Center-main` `Sidebar.tsx` | `AppLayout.tsx` + `config/navigation.ts` (4 roles: Manager, Receptionist, Coach, Member) | `/api/auth/me`, role claims |
| **Executive Overview Dashboard** | `shadcn-admin` Dashboard + `Sport_Center-main` `OverviewPage.tsx` | `/dashboard/manager`, `/dashboard/receptionist`, `/dashboard/coach`, `/dashboard/member` | `/api/reports/revenue`, `/api/reports/members`, `/api/bookings/*`, `/api/payments/*` |
| **Auth & Public Landing** | `shadcn-admin` Auth + `Sport_Center-main` Home | `/`, `/login`, `/register`, `/forgot-password`, `/verify-email` | `/api/auth/*`, `/api/sports`, `/api/packages`, `/api/facilities` |
| **DataTable + Filter Toolbar + Modal CRUD** | `shadcn-admin` Users & Tasks | `/users`, `/memberships`, `/front-desk`, `/catalog` | `/api/users/*`, `/api/packages/*`, `/api/subscriptions/*`, `/api/front-desk/*`, `/api/sports/*`, `/api/facilities/*`, `/api/coaches/*` |
| **Calendar & Schedule Grid** | `TailAdmin` Calendar + `Sport_Center-main` `SchedulePage.tsx` | `/scheduling`, `/bookings` | `/api/classes/*`, `/api/bookings/*` |
| **Billing, Invoices & VNPay Checkout** | `TailAdmin` Invoices + `Sport_Center-main` `PaymentPage.tsx` | `/payments`, `/audit-logs` (Flow 3) | `/api/payments/*`, `/api/payments/online/vnpay/*`, `/api/audit-logs` |
| **Analytics, Charts & PDF/Excel Exports** | `shadcn-admin` Analytics + `Sport_Center-main` `ReportsPage.tsx` | `/reports/*` (Flow 3 — Revenue, Members, Classes, Bookings) | `/api/reports/revenue`, `/api/reports/members`, `/api/reports/classes`, `/api/reports/bookings` |
| **Check-in, Attendance & Workout Tracking** | `shadcn-admin` Detail Drawer + Progress Cards | `/attendance`, `/training` (Flow 4) | Flow 4 APIs (Check-in, Attendance, Workout Plans, Progress & Feedback) |

---

## 7. Team Upgrade Checklist (Using the Installed AI Skills)

When upgrading an existing screen or building a Flow 3 / Flow 4 module, follow this 3-step loop:

1. **Plan & Design (`ui-ux-pro-max` + `frontend-design`):**
   - Read this `MASTER.md` (plus `pages/<page-name>.md` if created).
   - Map exact Backend DTO fields first — never invent unbacked UI metrics.
2. **Implement (`vercel-react-best-practices`):**
   - Parallelize independent fetches with `Promise.all`, guard stale responses with `AbortController`, avoid unnecessary re-renders, and keep files cleanly scoped inside `Frontend/src/features/<module>/`.
3. **Audit & Verify (`web-design-guidelines` + Live Browser Preview):**
   - Run `npm run typecheck` and `npm run build` in `Frontend/`.
   - Audit accessibility, responsive layouts (`1440px` desktop & `390px` mobile), zero console errors, and Vietnamese copy polish before opening a PR.
