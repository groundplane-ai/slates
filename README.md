# Agent Slates

Single-file offline HTML tools that coding agents install, populate, and update beside your repository. Each slate runs over `file://` with strict `connect-src 'none'` CSP, zero build steps, and a plain `.js` sidecar for state.

[Browse the live gallery](https://groundplane-ai.github.io/slates/) or open [`docs/index.html`](docs/index.html) offline. Select a screenshot to try the demo.

---

## How It Works (30 Seconds)

1. Drop a `.html` file from [`slates/`](slates/) into your repo (for example `slates/adr-atlas.html` into `.slates/`).
2. Double-click it in a browser to see its built-in demo data, or tell Claude Code, Codex, Antigravity, or Cursor:
   > Read `adr-atlas.html` and install it for this repository.
3. The agent inspects your codebase, writes a colocated `adr-atlas.js` data file, adds a 2-line `on-demand` pointer to `AGENTS.md`, and gives you a `file://` link.
4. In the browser, filter items, check boxes, and add notes — then click **Copy Prompt** to hand structured instructions back to the agent, or click **Save** to write `.js` updates locally.

The sidecar file uses a one-line JS global wrapper so `file://` loads and hot-reloads cleanly without running a local HTTP server:

```js
(window.__AGENT_SLATES__ ||= {})["adr-atlas"] = {
  "schemaVersion": "1.0",
  "project": { "name": "Core Platform", "updatedBy": "codex" },
  "adrs": [ ... ]
};
```

No terminal? Upload or attach any slate HTML to ChatGPT or Claude Desktop, pick **Chat App** mode inside the slate, and click **Paste AI Reply** to merge the returned JSON block in the browser.

---

## Why This Shape?

- **`file://` without CORS or servers**: Browsers block `fetch("data.json")` on `file://`, and running a separate daemon per repository is brittle. Assigning pretty-printed JSON to `window.__AGENT_SLATES__["<id>"]` inside `<id>.js` works in every browser and leaves readable git diffs.
- **Strict `connect-src 'none'` CSP**: Every `.html` slate blocks outbound network calls, form submissions, and plugins at the browser policy layer, so opening a file shared by someone else does not phone home.
- **Vendored libraries remain directly LLM-editable**: Larger tools (D3, Cytoscape, Chart.js, Marked, Rough.js) are bundled offline into `<id>.html` with [`scripts/pack-slate.mjs`](scripts/pack-slate.mjs). Minified vendor blocks sit inside `<!-- agent-slate:vendor:start -->` with SHA-256 verification scoped only to vendor scripts, so an LLM can still edit HTML/CSS/JS zones directly inside the shared `.html` file without `src/` or `npm install`.
- **Lean context budget**: Almost every slate registers in `AGENTS.md` with `activation: "on-demand"` (1–3 lines), so agents don't pay token overhead on tools you aren't using in the current session.

---

## Six Slates to Start With

All **35 slates** (`starter-slate.html` + 34 tools under `slates/`) follow Spec v1.0. Six that show the range best:

| Slate | Stack | What it is for |
|---|---|---|
| [`slates/adr-atlas.html`](slates/adr-atlas.html) | D3.js | Interactive force-directed component map, ADR supersede chains, drift flags, and session diffs |
| [`slates/api-contracts.html`](slates/api-contracts.html) | Cytoscape.js | Producer-to-endpoint-to-consumer blast-radius graph, OpenAPI/SDK drift, and breaking-change windows |
| [`slates/eval-scorecard.html`](slates/eval-scorecard.html) | Chart.js | Pareto frontier scatter, suite breakdowns, capability radar, and side-by-side LLM failure diffs |
| [`slates/codebase-quiz.html`](slates/codebase-quiz.html) | Zero-dep | Project revision quizzes seeded by your agent before a >2m run so you stay calibrated with changed files; "I don't know" answers build a To Learn list with a teach-me prompt, and questions can carry simple diagrams |
| [`slates/floorplan-studio.html`](slates/floorplan-studio.html) | Rough.js + Canvas | 2D room layout editor with hand-drawn Sketch and CAD Blueprint modes, clearance checks, and PNG export |
| [`slates/orbit-arcade.html`](slates/orbit-arcade.html) | WebGL + Canvas | Single-file WebGL nebula shader and 60fps gravity slingshot arcade with a built-in Level Lab |

Additional slates in [`slates/`](slates/) cover:
- **Engineering & Operations**: `status-tracker` (with an optional, opt-in follow-up runner that starts your coding agent on a schedule to run due Verify checks; see [`SPEC.md`](SPEC.md) §10), `spec-studio` (Marked), `audit-board`, `rollout-tracker`, `ui-review`, `review-deck`, `qa-matrix`, `incidents`, `deps-radar`, `slate-hub`.
- **Wait-Time & Personal**: `wait-puzzle` (4x4 Connections, 5-letter Word Drop, riddles seeded during long agent tasks), `decision-matrix`, `trip-slate`, `study-slate`, `content-studio`, `pipeline-slate`, `goal-slate`, `meal-slate`, `reno-slate`, `event-slate`, `wellness-slate`, `budget-slate`, `home-hunt`, `book-vault`, `gift-slate`, `garden-slate`, `family-care`.
- **Template**: [`starter-slate.html`](starter-slate.html) — copy this file and ask an agent to build a new slate from its embedded `BUILD A NEW SLATE FROM THIS TEMPLATE` guide.

---

## Trade-Offs and Limits

- **Disk writes from the browser**: Direct in-place overwrite of `<id>.js` uses the File System Access API (Chromium browsers). Firefox and Safari fall back to downloading the updated `.js` file, or copying the prompt back to a coding agent.
- **Size ceiling for single-file portability**: [`scripts/validate-slate.mjs`](scripts/validate-slate.mjs) enforces a soft 600 KB budget so files stay quick to share and inspect; heavy dependencies like full Mermaid (~2.5 MB+) are intentionally avoided.
- **Local single-user workflow**: State lives in `<id>.js` and `localStorage` drafts in your repo rather than a real-time multiplayer backend.
- **No background processes by default**: The one exception is `status-tracker`'s optional follow-up runner, an OS scheduler entry (systemd timer, launchd, cron or Windows Task Scheduler) you install only on request and remove with its `## UNINSTALL` steps.

---

## CLI and Specification

```bash
# Validate every slate against Spec v1.0, offline CSP, syntax, and SHA-256 vendor hashes
node scripts/validate-slate.mjs starter-slate.html slates/*.html

# Scaffold, add an offline vendor bundle, and pack src/<id>/ -> slates/<id>.html
node scripts/pack-slate.mjs --init src/my-slate --id my-slate --name "My Slate"
node scripts/pack-slate.mjs --add-vendor-file src/my-slate --file ./lib.min.js --name mylib --version 1.0.0 --license MIT --global MyLib
node scripts/pack-slate.mjs src/my-slate --out slates/my-slate.html

# Seed codebase-quiz.js or wait-puzzle.js before a multi-minute agent run
node skills/wait-time-slates/scripts/seed-wait-slate.mjs --slate codebase-quiz --dir .slates --payload quiz.json --copy-html

# Refresh screenshots after UI changes, then rebuild the offline gallery.
# Add --slate <id> to capture just one demo.
node scripts/capture-previews.mjs
node scripts/build-gallery.mjs

# Run 8 automated cross-harness compatibility test suites
node scripts/test-harness-compat.mjs
```

Commit refreshed screenshots under [`docs/previews/`](docs/previews/) with the generated gallery. Playwright opens selected tabs and charts before capture. With only Chrome or Chromium installed, the script captures each demo's opening view. The [Pages workflow](.github/workflows/ci.yml) fills in missing screenshots before deployment.

- [`SPEC.md`](SPEC.md) — Agent Slates v1 specification (manifest, instructions sections, CSP, JSON envelope).
- [`docs/VENDORING.md`](docs/VENDORING.md) — Inlining CSP-safe libraries and keeping standalone `.html` files LLM-editable.
- [`skills/wait-time-slates/SKILL.md`](skills/wait-time-slates/SKILL.md) — Skill instructions for seeding quizzes and puzzles during >2 minute runs.
- [`docs/HARNESS-COMPATIBILITY.md`](docs/HARNESS-COMPATIBILITY.md) — Verification matrix across Claude Code, Codex CLI, Antigravity CLI, Cursor, and ChatGPT/Claude Desktop.
- [`LICENSE`](LICENSE) — MIT.
