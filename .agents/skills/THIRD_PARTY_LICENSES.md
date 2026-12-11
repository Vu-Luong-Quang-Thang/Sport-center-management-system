# Third-Party Licenses & Notices — `.agents/skills/`

The skills in `.agents/skills/` redistribute third-party open-source skill packages licensed under the **MIT License**. In accordance with MIT redistribution requirements, the full upstream copyright and license notices for all included skill suites are preserved verbatim below.

| Suite | Source / Upstream Repository | Imported Commit SHA | License | Copyright Holder |
|---|---|---|---|---|
| **UI/UX Pro Max** | `ionodeionode/ui-ux-pro-max-skill` (`nextlevelbuilder/ui-ux-pro-max-skill`) | `9ea32acb021f2a8cc1389cc941f9219c75d16e8e` | MIT | Next Level Builder |
| **Ponytail** | `ionodeionode/ponytail` (`DietrichGebert/ponytail`) | `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10` | MIT | DietrichGebert |
| **Agent Skills** | `ionodeionode/agent-skills` (`addyosmani/agent-skills`) | `57d90c8b288b6d87787e6451f24af6e095ef4488` | MIT | Addy Osmani |
| **Superpowers** | `ionodeionode/superpowers` (`obra/superpowers`) | `22f0b463e7a5e579904dd6211a520321035526f7` | MIT | Jesse Vincent |

---

## 1. UI/UX Pro Max (`nextlevelbuilder/ui-ux-pro-max-skill`)

- **Imported Revision:** `ionodeionode/ui-ux-pro-max-skill@9ea32acb021f2a8cc1389cc941f9219c75d16e8e`
- **Applies to:** `.agents/skills/ui-ux-pro-max/`
- **Local Modifications:** Trimmed trailing whitespace in `scripts/design_system.py` for repository `git diff --check` compliance.

```text
MIT License

Copyright (c) 2024 Next Level Builder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Ponytail (`DietrichGebert/ponytail`)

- **Imported Revision:** `ionodeionode/ponytail@ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10`
- **Applies to:** `.agents/skills/ponytail/`, `ponytail-audit/`, `ponytail-debt/`, `ponytail-gain/`, `ponytail-help/`, `ponytail-review/`

```text
MIT License

Copyright (c) 2026 DietrichGebert

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 3. Agent Skills (`addyosmani/agent-skills`)

- **Imported Revision:** `ionodeionode/agent-skills@57d90c8b288b6d87787e6451f24af6e095ef4488` (matches `addyosmani/agent-skills@57d90c8b288b6d87787e6451f24af6e095ef4488`)
- **Applies to:** `.agents/skills/accessibility-engineering/`, `api-and-interface-design/`, `browser-testing-with-devtools/`, `ci-cd-and-automation/`, `code-review-and-quality/`, `code-simplification/`, `constraint-driven-development/`, `context-engineering/`, `debugging-and-error-recovery/`, `deprecation-and-migration/`, `documentation-and-adrs/`, `doubt-driven-development/`, `frontend-ui-engineering/`, `git-workflow-and-versioning/`, `idea-refine/`, `incremental-implementation/`, `interview-me/`, `observability-and-instrumentation/`, `performance-optimization/`, `planning-and-task-breakdown/`, `security-and-hardening/`, `shipping-and-launch/`, `source-driven-development/`, `spec-driven-development/`, `test-driven-development/`, `using-agent-skills/`

```text
MIT License

Copyright (c) 2025 Addy Osmani

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 4. Superpowers (`obra/superpowers`)

- **Imported Revision:** `ionodeionode/superpowers@22f0b463e7a5e579904dd6211a520321035526f7` (matches `obra/superpowers@22f0b463e7a5e579904dd6211a520321035526f7`)
- **Applies to:** `.agents/skills/brainstorming/`, `diagnosing-superpowers/`, `dispatching-parallel-agents/`, `executing-plans/`, `finishing-a-development-branch/`, `receiving-code-review/`, `requesting-code-review/`, `subagent-driven-development/`, `superpowers-test-driven-development/`, `systematic-debugging/`, `using-git-worktrees/`, `using-superpowers/`, `verification-before-completion/`, `writing-plans/`, `writing-skills/`
- **Local Modifications:** Renamed `test-driven-development` to `superpowers-test-driven-development` and updated internal references to prevent name collision with `agent-skills`.

```text
MIT License

Copyright (c) 2025 Jesse Vincent

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
