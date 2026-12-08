# Agent Slates Harness Compatibility Report

Verified by the automated smoke harness [`scripts/test-harness-compat.mjs`](../scripts/test-harness-compat.mjs) (`node scripts/test-harness-compat.mjs`).

Every commit runs this suite in GitHub Actions (`.github/workflows/ci.yml`) against temporary isolated workspaces to guarantee **all 34 slates** (`starter-slate.html` + 33 domain slates under `slates/`) work across coding agents, chat apps, author packaging tools, and wait-time seeders without external dependencies or network access.

---

## Verified Harnesses & Workflows

| Suite | Scope | What It Verifies |
|---|---|---|
| **Suite 1 — Coding Agent Install** | Claude Code (`CLAUDE.md`), Codex CLI (`AGENTS.md`), Antigravity CLI (`GEMINI.md`), Cursor (`.cursor/rules`) | Valid `#agent-slate-manifest`, non-empty `#llm-install-instructions` (`## INSTALL`, `## UPGRADE`, `## SCHEMA`, `## VALIDATE`), valid strict-JSON `.js` envelope extraction, and idempotent instruction-file patching (`AGENTS.md` stays lean with `on-demand` indexing). |
| **Suite 2 — Non-Destructive Upgrade** | All 34 slates | Injects realistic user mutations into `<id>.js` and verifies upgrade logic preserves human decisions/customizations without clobbering `project.ui`. |
| **Suite 3 — ChatGPT / Claude Desktop Mode** | All 34 slates | Executes `extractJsonFromReply()` against fenced markdown replies to verify partial JSON patching works cleanly without terminal access. |
| **Suite 4 — Offline CSP & Size Check** | All 34 slates | Runs `scripts/validate-slate.mjs` across every standalone `.html` slate and generated `.js` file, enforcing `connect-src 'none'`, valid ES syntax, and budget limits. |
| **Suite 5 — Zero-Dep Packer Round-Trip** | `slates/decision-matrix.html` | Runs `pack-slate.mjs --unpack` -> packs cleanly -> passes `validate-slate.mjs` with zero warnings and identical schema behavior. |
| **Suite 6 — Vendored Direct-Edit & SHA-256** | All 5 vendored slates (`adr-atlas`, `api-contracts`, `eval-scorecard`, `floorplan-studio`, `spec-studio`) | Unpack/pack round-trip, simulates an LLM directly editing CSS/HTML/JS zones inside the standalone `.html` without `src/` or `node_modules`, confirms `validate-slate.mjs` passes (`PASS`), unpacks edited HTML back cleanly, and confirms SHA-256 tamper detection rejects mutated vendor scripts. |
| **Suite 7 — Scaffolding, Vendor CLI & Wait-Time Seeder** | `pack-slate.mjs` (`--init`, `--add-vendor-file`) & `seed-wait-slate.mjs` | Verifies `--init` resets `instructions.md` to `v1.0.0`, `--add-vendor-file` stamps `vendor/` + `manifest.json` + SHA-256, and `skills/wait-time-slates/scripts/seed-wait-slate.mjs` seeds valid `codebase-quiz.js` and `wait-puzzle.js` bundles that pass `validate-slate.mjs`. |
| **Suite 8 — Status Tracker Follow-up Runner** | `slates/status-tracker.html` (v2.4.0) | Runs the slate's own `## VALIDATE` command against new data, legacy data without follow-up fields (legacy envelope) and six invalid variants; checks that Paste-AI-Reply merges and full replacements preserve `followUp`, `followUpConfig` and `followUpRuns`; fills every scheduler template (systemd, launchd, cron, Task Scheduler) from the instructions block; and runs the generated POSIX runner end to end with a fake agent command (due, paused, nothing-due and overlapping-lock cases, in a path with a space and an apostrophe). |
| **Suite 9 — Codebase Quiz v1.1** | `slates/codebase-quiz.html` (v1.1.0) | Runs the slate's own `## VALIDATE` command against `DEMO_DATA` (with visual questions), legacy data without `learnList` / visuals, and 7 invalid cases (unknown edge node, unknown group member, bad shape, empty highlight, `optionVisuals` length, malformed `unknown` answer, bad `learnList` status); evaluates the pure visual renderer to confirm SVG output, HTML escaping of data-file text and the text description used in prompts; and checks that Paste AI Reply and full-file reloads preserve and update `learnList` and `unknown` answers. |

---

## Running Locally

```bash
node scripts/validate-slate.mjs starter-slate.html slates/*.html
node scripts/test-harness-compat.mjs
```
