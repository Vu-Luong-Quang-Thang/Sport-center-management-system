# Shared AI Agent Skills — Sports Center Management System (SCMS)

This directory contains project-scoped `SKILL.md` packages automatically discovered on demand by AI coding assistants (Antigravity, Claude Code, Cursor, GitHub Copilot, Codex, Windsurf).

> **Precedence Rule:** Project rules in [`AGENTS.md`](../../AGENTS.md) and [`context.md`](../../context.md) always take precedence over generic examples inside third-party skills (for example: `.NET 10` + `EF Core 8.x`, React 19 + TypeScript 5.7 + Tailwind CSS 4, no unapproved npm/NuGet dependencies, and strict Backend RBAC enforcement).

## Skill Suites Included

| Suite | Source Repository | Pinned Commit SHA | Skills | Primary Use in SCMS |
| :--- | :--- | :--- | :---: | :--- |
| **SCMS Team Workflow** | Project-native | — | 1 | `github-issue-writer` — standardized English GitHub Issues (`Goal` / `Done when`). |
| **UI/UX Pro Max** | `ionodeionode/ui-ux-pro-max-skill` (upstream: `nextlevelbuilder/ui-ux-pro-max-skill`, MIT) | `9ea32acb021f2a8cc1389cc941f9219c75d16e8e` | 1 | `ui-ux-pro-max` — UI/UX design intelligence, palettes, typography, chart selection, responsive layout, and 141 UX/accessibility rules. |
| **Ponytail** | `ionodeionode/ponytail` (upstream: `DietrichGebert/ponytail`, MIT) | `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10` | 6 | `ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help` — minimalist senior-dev diffs, reuse over bloat, and cross-caller bug review. |
| **Agent Skills** | `ionodeionode/agent-skills` (upstream: `addyosmani/agent-skills`, MIT) | `57d90c8b288b6d87787e6451f24af6e095ef4488` | 26 | Lifecycle & frontend quality skills including `frontend-ui-engineering`, `accessibility-engineering`, `api-and-interface-design`, `code-review-and-quality`, `code-simplification`, `performance-optimization`, `security-and-hardening`, and `test-driven-development`. |
| **Superpowers** | `ionodeionode/superpowers` (upstream: `obra/superpowers`, MIT) | `22f0b463e7a5e579904dd6211a520321035526f7` | 15 | Structured agentic workflows including `brainstorming`, `writing-plans`, `executing-plans`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, and `superpowers-test-driven-development`. |

## Licenses & Automated Validation

- **Third-Party Attribution:** Full verbatim MIT copyright and permission notices plus verified commit revisions for all four upstream suites are maintained in [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
- **Local Modifications After Import:** (1) Renamed Superpowers' `test-driven-development` to `superpowers-test-driven-development` to avoid collision with `agent-skills`; (2) trimmed trailing whitespace in `ui-ux-pro-max/scripts/design_system.py` so `git diff --check` passes cleanly.
- **CI Checks:** `.github/workflows/ci.yml` (`AI Skills Validation`) verifies skill discovery frontmatter (`SKILL.md`), `node --check` on JS/CJS/MJS scripts, `bash -n` on shell scripts, `python3 -m py_compile` + `ui-ux-pro-max` search smoke test, and clean diff whitespace.

## Naming & Environment Notes

1. **Deduplicated TDD Skill Name:** Both `agent-skills` and `superpowers` ship a `test-driven-development` skill. To preserve both without collision:
   - `.agents/skills/test-driven-development/` comes from `agent-skills`.
   - `.agents/skills/superpowers-test-driven-development/` comes from `superpowers` (with internal `superpowers` references updated accordingly).
2. **Using `ui-ux-pro-max` on Windows (With or Without Python 3):**
   - If Python 3 is installed locally, run `.agents/skills/ui-ux-pro-max/scripts/search.py` as documented in `ui-ux-pro-max/SKILL.md`.
   - If Python 3 is not installed (or `python.exe` points to the Windows Store stub), read `ui-ux-pro-max/references/quick-reference.md`, `ui-ux-pro-max/references/pro-rules.md`, and query `ui-ux-pro-max/data/*.csv` (`ux-guidelines.csv`, `styles.csv`, `colors.csv`, `charts.csv`, `stacks/react.csv`, `stacks/html-tailwind.csv`) directly with file/search tools.
