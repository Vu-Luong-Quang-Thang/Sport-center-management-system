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
- Shared team skills live in `.agents/skills/`:
  - `github-issue-writer`: drafting GitHub Issues & PR checklists.
  - `frontend-design`, `ui-ux-pro-max`, `web-design-guidelines`, `vercel-react-best-practices`: designing, building, auditing, and optimizing Frontend UI.
- Frontend design source of truth: read `design-system/smartgym-scms/MASTER.md` before creating or redesigning any UI page or component.

## 4. Verification Before Finishing
When modifying application code (as applicable):
- Backend:
  - `dotnet build backend\SmartGym.slnx`
  - `dotnet test backend\SmartGym.Tests\SmartGym.Tests.csproj`
- Frontend:
  - `npm run build` (inside `Frontend/`)
- For database changes, verify EF Core migrations; for API changes, update Swagger/endpoint docs; for UI or diagram changes, include screenshots or updated previews.
