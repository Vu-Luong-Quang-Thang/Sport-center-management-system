# Agent Instructions — Sports Center Management System (SCMS)

Read `context.md` for project scope, roles, and core flows, and follow `CONTRIBUTING.md` and `docs/SETUP.md` when working in this repository.

## Shared Project Context
- Use `context.md` as the team's shared reference when planning work, clarifying roles, and deciding which business flow owns a feature.
- The document is intended to keep collaboration consistent and help the team finish the project; it should guide work without blocking useful improvements.
- Team members may propose changes that improve delivery, maintainability, or clarity. Discuss proposals that affect scope, roles, business flows, integrations, or architecture before implementing them.
- When the team approves a material change, update `context.md` and any affected documentation in the same Pull Request so the shared reference remains current.
- If a task is ambiguous or appears inconsistent with the agreed four-flow scope, raise it with the team instead of silently introducing a different interpretation.

## 1. Architecture & Stack Constraints
- **Backend:** ASP.NET Core Web API targeting `.NET 10` (`net10.0`) with Clean Architecture (`Domain`, `Application`, `Infrastructure`, `Api`), `Entity Framework Core 8`, PostgreSQL, and `xUnit`.
  - Keep Entity Framework Core packages on `8.x`; do not upgrade EF Core packages without explicit team approval and full build/test verification.
- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS 4.

## 2. Security & Configuration Rules
- Enforce authentication, role-based access control (RBAC), and input validation on Backend APIs—never rely solely on Frontend UI checks.
- Never commit `.env`, `Frontend/.env`, `appsettings.Development.json`, `appsettings.Local.json`, `secrets.json`, database dumps, or real credentials.
- Use `templates/Frontend.env.example`, `templates/appsettings.Development.example.json`, and `.NET User Secrets` for local configuration.

## 3. Coding, Formatting & Git Workflow
- Respect `.editorconfig` and `.gitattributes` (UTF-8, final newline at EOF, LF for `.md`/`.ts`/`.tsx`/`.json`, CRLF for `.cs`/`.csproj`/`.slnx`/`.ps1`).
- Use branch prefixes `feature/<short-name>`, `fix/<short-name>`, or `docs/<short-name>`.
- Keep commits focused on a single logical change; never bundle unrelated edits.
- Link every Pull Request to an issue (`Closes #<issue-number>`) and complete `.github/PULL_REQUEST_TEMPLATE.md`.
- Shared team skills live in `.agents/skills/` (see `.agents/skills/README.md` and Section 5 below).

## 4. Verification Before Finishing
When modifying application code (as applicable):
- Backend:
  - `dotnet build backend\SmartGym.slnx`
  - `dotnet test backend\SmartGym.Tests\SmartGym.Tests.csproj`
- Frontend:
  - `npm run build` (inside `Frontend/`)
- For database changes, verify EF Core migrations; for API changes, update Swagger/endpoint docs; for UI or diagram changes, include screenshots or updated previews.

## 5. Shared AI Agent Skills (`.agents/skills/`)
Activate relevant skills from `.agents/skills/` on demand according to the task:
- **GitHub Issues:** `github-issue-writer` before drafting or breaking down GitHub Issues.
- **Frontend UI/UX & Accessibility:** `ui-ux-pro-max`, `frontend-ui-engineering`, and `accessibility-engineering` when designing, building, or polishing React + Tailwind CSS interfaces, dashboards, charts, forms, and responsive layouts. (If Python 3 is unavailable on Windows for `ui-ux-pro-max/scripts/search.py`, read `ui-ux-pro-max/references/*.md` and search `ui-ux-pro-max/data/*.csv` directly.)
- **Minimalist Code & Reviews (`ponytail` & `agent-skills`):** `ponytail`, `code-simplification`, `ponytail-review`, and `code-review-and-quality` to prefer reusing existing SCMS components/utilities, avoid unnecessary abstractions or unapproved packages, and check callers outside the diff.
- **Planning, Debugging & Verification (`superpowers` & `agent-skills`):** `brainstorming`, `writing-plans`, `systematic-debugging`, `test-driven-development` / `superpowers-test-driven-development`, and `verification-before-completion` before declaring complex tasks done.
- **Repository Precedence:** Rules in this `AGENTS.md`, `context.md`, `Backend/ARCHITECTURE.md`, and `Frontend/ARCHITECTURE.md` always override generic stack or workflow suggestions inside third-party skills.
