# Agent Slates Specification (v1.0)

This document defines the **Agent Slates v1** convention: a minimal, zero-dependency contract for single-file `.html` apps that coding agents self-install, maintain, and upgrade inside any repository.

> **Guiding principle:** Agent Slates is a **protocol + starter kit**, not a runtime framework. Consuming a slate must never require `npm install`, a build step, a local server, or an MCP daemon. The only exception is an explicitly opt-in, OS-scheduled runner (§10), which is never required to view or use a slate.

---

## 1. Two-File `file://`-Native Architecture

Every installed slate consists of two sibling files:

| File | Role | Mutability |
|---|---|---|
| `<id>.html` | Standalone browser UI, manifest, embedded LLM instructions, and Prompt Compiler | Immutable by target projects (overwrite to upgrade) |
| `<id>.js` | Source-of-truth project data wrapped in a single-line JS envelope | Maintained by coding agents (and validated before session end) |

### Directory placement
- **Single slate in a repo:** workspace root (`<id>.html` + `<id>.js`) **or** `.slates/`.
- **Multiple slates in a repo (recommended for 2+):** `.slates/` directory at the workspace root:
  ```text
  .slates/
  ├── workspace.js          # Optional shared project branding, owner, repos, invariants pointer
  ├── slate-hub.html        # Optional unified launcher / badge bar
  ├── status-tracker.html
  ├── status-tracker.js
  ├── adr-atlas.html
  └── adr-atlas.js
  ```

---

## 2. Data File Envelope (`<id>.js`)

To work directly over `file://` without CORS failures *and* allow multiple slates to coexist in the same page (e.g., `slate-hub.html`), `<id>.js` MUST contain **strict JSON** inside this exact envelope:

```js
(window.__AGENT_SLATES__ ||= {})["<id>"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "Example",
    "subtitle": "Short description",
    "ownerName": "Owner",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude"
  }
};
```

### Rules
1. **Strict JSON body**: double-quoted keys, no trailing commas, no comments, no JS expressions inside the object.
2. **Pretty-printed multi-line JSON** (2-space indent) is strongly recommended so git diffs remain readable and concurrent edits merge cleanly.
3. **1-line Node validation** MUST succeed for every `<id>.js`:
   ```bash
   node -e 'const fs=require("fs"),r=fs.readFileSync("<id>.js","utf8"); JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); console.log("<id>.js valid");'
   ```
4. **Hot reload**: `<id>.html` reloads `<id>.js` in place by injecting a fresh `<script src="./<id>.js?t=<timestamp>">` tag and re-reading `window.__AGENT_SLATES__["<id>"]`.
5. **Demo fallback**: If `window.__AGENT_SLATES__?.["<id>"]` is absent when `<id>.html` opens, the slate SHOULD render built-in `DEMO_DATA` with a prominent **Demo Preview** banner and a **Copy Install Prompt** button so anyone can preview a shared `.html` file before installing it.

---

## 3. Shared Workspace Branding (`workspace.js`, Optional)

When a repository installs multiple slates in the same folder, an optional `workspace.js` file may define shared branding and metadata:

```js
(window.__AGENT_SLATES__ ||= {})["workspace"] = {
  "schemaVersion": "1.0",
  "name": "MyProject",
  "subtitle": "Core platform & services",
  "ownerName": "Owner",
  "workspaceRoot": "/absolute/path/to/workspace",
  "repositories": ["api", "web", "infra"],
  "ui": {
    "title": "MyProject",
    "badgeText": "M",
    "browserTabTitle": "MyProject · Status Tracker",
    "accentColor": "#4f46e5",
    "sidebarColor": "",
    "surfaceTint": "neutral",
    "defaultMode": "system",
    "density": "comfortable",
    "faviconColor": "#4f46e5"
  }
};
```

Slates load `<script src="./workspace.js"></script>` before `<script src="./<id>.js"></script>` and merge `workspace.ui` underneath per-slate `project.ui` (silently ignoring missing `workspace.js`). Legacy `headerColor` / `headerAccent` keys remain supported as fallbacks for `sidebarColor` / `accentColor`.

---

## 4. Machine-Readable Manifest

Every compliant `<id>.html` MUST include a valid JSON manifest inside `<head>`:

```html
<script type="application/json" id="agent-slate-manifest">
{
  "specVersion": "1.0",
  "id": "adr-atlas",
  "name": "Architecture & ADR Atlas",
  "version": "1.0.0",
  "schemaVersion": "1.0",
  "description": "Tracks ADRs, component boundaries, invariants, and codebase glossary.",
  "dataFile": "./adr-atlas.js",
  "activation": "on-demand",
  "agentsBlockId": "agent-slate:adr-atlas",
  "promptActions": ["drift-audit", "draft-adr", "refresh-atlas", "single", "swarm", "cross-harness"],
  "tags": ["architecture", "adr", "onboarding"],
  "author": "agent-slates",
  "license": "MIT"
}
</script>
```

### Required manifest fields
- `specVersion`: `"1.0"`
- `id`: lowercase kebab-case slug (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), matching `<id>.html` and `<id>.js`
- `name`: human-readable slate title
- `version`: semver of the `.html` template (`X.Y.Z`)
- `schemaVersion`: data schema version (`"1.0"`)
- `description`: concise one-sentence summary
- `dataFile`: relative path (`"./<id>.js"`)
- `activation`: `"always"` or `"on-demand"`
- `agentsBlockId`: `"agent-slate:<id>"` (used to fence the `AGENTS.md` block)

---

## 5. Embedded LLM Operating Instructions

Every compliant `<id>.html` MUST include a `<script type="text/markdown" id="llm-install-instructions">` block inside `<head>` containing these standardized top-level sections:

1. **`## INSTALL`** — How an agent inspects the target repository (gathering real evidence, never leaving placeholder text), writes `<id>.js`, patches `AGENTS.md`, validates, and returns a clickable `file://` link.
2. **`## UPGRADE`** — Non-destructive upgrade protocol when the user replaces `<id>.html` with a newer version and asks to *"check `<id>` for updates"*. Must explicitly forbid deleting or resetting existing project data.
3. **`## SCHEMA`** — Minimal complete `<id>.js` example plus explicit allowed enum values for all constrained fields.
4. **`## AGENTS.MD BLOCK`** — Exact fenced block to install into `AGENTS.md` (and short pointer for `CLAUDE.md` / `GEMINI.md` if separate):
   ```markdown
   <!-- agent-slate:<id>:start -->
   ...
   <!-- agent-slate:<id>:end -->
   ```
5. **`## VALIDATE`** — Zero-dependency Node validation command and referential integrity checks (unique IDs, valid cross-references).
6. **`## UNINSTALL`** — Clean removal steps (remove fenced `AGENTS.md` block, archive or delete `<id>.js` and `<id>.html` only with user confirmation).
7. **`## CHAT APP MODE`** *(recommended)* — Concise instructions for ChatGPT / Claude Desktop users who upload `<id>.html` or `<id>.json` into a Project and exchange fenced `json` replies without filesystem access.

---

## 6. The `AGENTS.md` Context-Budget Rule

Installing many slates must **not** bloat `AGENTS.md` on every session.

- **`activation: "always"`** *(reserve for 1–2 workspace-wide ledgers such as `status-tracker`)*:
  - May install a concise start/during/end-of-session protocol (~20–45 lines) in `AGENTS.md`.
- **`activation: "on-demand"`** *(default for all specialized slates: ADRs, UI reviews, audits, rollouts, specs, incidents)*:
  - MUST install only a **compact 1–4 line index entry** in `AGENTS.md` describing *when* to activate it and pointing to `<id>.html` (`#llm-install-instructions`) and `<id>.js`.
  - Example:
    ```markdown
    <!-- agent-slate:adr-atlas:start -->
    - **Architecture & ADR Atlas** (`adr-atlas.html` / `adr-atlas.js`): Read before major refactors, cross-boundary changes, or onboarding. Update when adding/superseding ADRs, changing service boundaries, or adding invariants. Full schema & rules live in `adr-atlas.html` (`#llm-install-instructions`).
    <!-- agent-slate:adr-atlas:end -->
    ```

---

## 7. Security & Trust Defaults (Safe Community Sharing)

Because an Agent Slate contains both executable browser JS and instructions read by coding agents, sharing slates requires strong defaults:

1. **Strict Offline CSP (required in `<head>`):**
   ```html
   <meta http-equiv="Content-Security-Policy" content="default-src 'self' file: 'unsafe-inline' data:; img-src 'self' file: data: blob:; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none';" />
   ```
   This guarantees zero external network calls, zero remote scripts/fonts/trackers, and zero data exfiltration while preserving local `<script src="./<id>.js">` loading and local image assets on `file://` and `http://localhost`.
2. **No external CDN links**: all CSS, icons (inline SVG/Unicode), diagrams, and JS must be embedded inside `<id>.html`.
3. **Auditable LLM instructions**: all agent instructions must live cleanly in `<script id="llm-install-instructions">` at the top of the file (never obfuscated or dynamically constructed).
4. **No hidden shell commands**: the `AGENTS.MD BLOCK` must never include shell commands other than pure read-only JSON/schema validation.
5. **Never store secrets**: slates may reference secret *names*, vault paths, or rotation dates, never secret values or tokens.

---

## 8. Browser UI & Prompt Compiler Contract

To give all Agent Slates a cohesive, predictable feel, every slate SHOULD provide:

1. **Standard Chrome & Theme Customization**: brand mark + title + slate subtitle/freshness badge + **Reload data**, **Open / Load `.js`**, **Save `<id>.js`** (progressive 3-tier: File System Access API direct write → download `.js` envelope → copy JSON), **Export JSON**, **Paste AI Reply**, **Light/Dark Theme**, and `project.ui` live customizer (`accentColor`, `sidebarColor`, `surfaceTint`, `defaultMode`, `density`).
2. **URL State Sync & Quick Jump**: active tab and primary filters sync with `location.hash` / query params; `⌘K` / `/` opens a quick-jump command palette.
3. **Smart Browser Draft Persistence**: inline human edits and pasted AI updates auto-save to `localStorage` (`agent-slate-draft:<id>`) with timestamp comparison so newer disk `<id>.js` updates from coding agents always take precedence.
4. **Selection & Agent Prompt Studio**:
   - Checkboxes / `+ Queue` buttons on primary records drive a collapsible Prompt Studio drawer (and docked selection pill when closed).
   - Compiles clean Markdown containing:
     - Workspace root and `<id>.js` path (or embedded JSON state in **Chat App** mode for ChatGPT / Claude Desktop)
     - Selected execution mode or slate-specific action (e.g. `Single Agent`, `Swarm`, `Cross-Harness Boss`, `Read-Only Audit`, `Chat App (ChatGPT / Claude)`, or domain actions)
     - Optional user constraints / notes input
     - Full structured context for every selected item + optional pinned guardrails / invariants
     - Explicit close-out instructions to update and validate `<id>.js` (or return a single fenced `json` block in Chat App mode)
   - **Paste AI Reply Importer**: extracts fenced `json` / `js` blocks or envelope payloads from ChatGPT / Claude replies, previews diff counts, and merges updates cleanly by `id`.
5. **Cross-Harness Safety**: Cross-Harness Boss mode must instruct the receiving agent never to recursively invoke its own CLI as a worker, to keep write scopes 100% disjoint (or use `git worktree`), to keep `<id>.js` edits coordinator-only, and to verify diffs/tests independently.
6. **Native Guided Help Tour**: Every v1 slate ships an offline, zero-dependency interactive help tour:
   - A `? Tour` button in the topbar (with an unseen indicator dot cleared once `localStorage` key `agent-slate-tour-seen:<id>` is `"1"`), a `Take 30s Tour` CTA in the `#demo-banner`, a `⌘K` `"Start Help Tour"` action, and the `?` hotkey (when not typing in an input).
   - Declarative `TOUR_STEPS` (minimum 6 slate-specific steps covering Welcome, core view/inspector, unique interactive capability, Prompt Studio + Chat App workflow, Paste AI Reply + Save/Drafts, and Theme Customizer) that auto-switch tabs/drawers before highlighting live DOM selectors via a spotlight overlay (`Escape` / `ArrowLeft` / `ArrowRight` / `Enter` supported).
7. **Two UI Archetypes (Engineering Shell vs. Consumer Mini-Apps)**:
   - **Engineering Slates (Tiers 1–3)**: Use the structured **Linear Quiet** shell (`228px` sidebar + Master-Detail inspector + Prompt Studio queue drawer) optimized for dense codebase triage and coding-agent queues.
   - **Consumer & Everyday Life Mini-Apps (Tiers 4–5)**: Replace the dark dev sidebar and ticket inspector with a domain-native **airy top app bar**, bespoke surface palette/typography, direct-manipulation canvas UI (weekly menu boards, plant shelf cards, star-rated cover shelves, Kanban pipelines, interactive habit rings, live slider podiums), a plain-English `✦ Ask AI` helper modal (with 1-click goals + `Paste AI Reply`), and a tucked-away `⚙ Settings` drawer (`#ui-presets`, `Save <id>.js`, Load/Export, Theme, Reset, and Install Prompt).

---

## 9. Vendored Libraries & Direct-LLM-Editability (Optional)

Slates remain zero-dependency by default, and most slates need zero third-party JS. When a slate genuinely benefits from a visualization, layout, physics, or parsing library (for example **D3.js**, **Rough.js**, **Chart.js**, **Marked**, or **Cytoscape.js**), it MAY inline CSP-safe UMD/IIFE bundles inside the single `.html` file using the rules below so consumers still open and share **one offline `.html` file**:

### 1. Manifest `"vendor"` Schema
Declare each inlined library inside `#agent-slate-manifest`:
```json
"vendor": [
  {
    "name": "d3",
    "version": "7.9.0",
    "license": "ISC",
    "global": "d3",
    "file": "d3.min.js",
    "bytes": 279812,
    "sha256": "<64-char lowercase hex SHA-256 of canonical script text>"
  }
]
```
- `sha256` MUST equal the SHA-256 hex digest of the canonicalized (`\r\n` → `\n`, `.trim()`, `</script` escaped to `<\/script`) JavaScript body inside its `<script data-vendor="...">` tag.
- Agents MUST source authentic upstream minified bundles (never hand-type or reconstruct library source from memory).

### 2. Bottom-of-`<body>` Tag Placement
- Never place minified vendor libraries in `<head>` or above `#llm-install-instructions`. Coding agents installing a slate only read lines 1–160.
- Place each `<script data-vendor="..." data-version="..." data-license="..." [data-global="..."] data-file="..." data-sha256="...">` tag inside `<body>`, **after** `./workspace.js` / `./<id>.js` and **before** the slate's application `<script>`:
  ```html
  <!-- agent-slate:vendor:start -->
  <!-- READ-ONLY VENDORED LIBRARIES (DO NOT EDIT — verified by SHA-256 in #agent-slate-manifest).
       Skip straight to "agent-slate:app:start" to edit this slate's application logic. -->
    <script data-vendor="roughjs" data-version="4.6.6" data-license="MIT" data-global="rough" data-file="rough.js" data-sha256="...">
      /* minified bundle */
    </script>
  <!-- agent-slate:vendor:end -->

  <!-- agent-slate:app:start -->
    <script>
      /* clean, unminified application code */
    </script>
  <!-- agent-slate:app:end -->
  ```

### 3. Direct-Edit-by-LLM Contract (File Portability Without Build Tools)
Recipients who receive only a single `<id>.html` file via email, Slack, or chat MUST be able to hand that file directly to an LLM to tweak copy, styles, or behavior **without** needing `src/` or `pack-slate.mjs`:
1. **Never minify app code**: `<style>`, `<body>` markup, and application JS (`agent-slate:app:start`) MUST remain clean, readable, unminified source.
2. **Zone fences**: Use explicit HTML comments (`<!-- agent-slate:styles:start/end -->`, `<!-- agent-slate:body:start/end -->`, `<!-- agent-slate:data:start/end -->`, `<!-- agent-slate:vendor:start/end -->`, `<!-- agent-slate:app:start/end -->`) so an LLM editing the standalone `.html` can skip lines inside `agent-slate:vendor:start..end` via `grep`/`sed`/targeted `read_file` without wasting context window.
3. **Hash isolation**: SHA-256 verification applies **only** to `<script data-vendor="...">` blocks—never to CSS, HTML, or application JS. Direct LLM edits to styles, layout, or app behavior keep `validate-slate.mjs` 100% green (`PASS`, 0 warnings).
4. **Instructions block**: Vendored slates SHOULD include a `## DIRECT EDITING` subsection in `#llm-install-instructions` stating which global (`window.<global>`) is available and telling downstream LLMs to skip `agent-slate:vendor:start..end`.
5. **Lossless unpack interop**: Running `node scripts/pack-slate.mjs --unpack <slate>.html --out src/<id>` peels `<script data-vendor="...">` back out into `src/<id>/vendor/` while preserving any direct LLM edits made to styles, HTML, or app JS.

### 4. CSP & Size Guardrails
- Strictly preserve `connect-src 'none'`, `object-src 'none'`, and **never** add `'unsafe-eval'`. Libraries that depend on `eval()`, `new Function()`, or runtime network fetches of remote scripts/fonts/WASM are incompatible.
- Keep total `.html` size under **600 KB** (`validate-slate.mjs` emits a soft warning above `600 KB` to encourage submodule bundling via `esbuild` when only part of a large library is used).

---

## 10. Optional Scheduled Runners (Opt-In Exception to "No Daemon")

A slate MAY describe an optional runner that starts the repository's coding agent headlessly on a schedule (for example `status-tracker`'s follow-up runner, which processes due `followUp` checks). It is the only sanctioned exception to the "no daemon" principle, and only under these rules:

1. **Explicit opt-in.** Agents install a runner only when the user asks for it, never as part of `## INSTALL` or `## UPGRADE`. The slate stays fully usable without it.
2. **OS-native scheduler, not a daemon.** Use a systemd user timer (Linux / WSL, `Persistent=true`), a launchd LaunchAgent (macOS), a cron line (fallback) or a Windows scheduled task. No long-running process, no network listener, no extra dependencies beyond the harness CLI (plus `flock` / `timeout` where available).
3. **Reviewable before install.** Every file and scheduler entry is generated from templates inside `#llm-install-instructions`; the slate UI shows exactly what will be written before the user hands an install prompt to their agent. The browser never writes, runs or sends anything itself.
4. **Harness-agnostic, permission-gated.** The runner invokes whichever harness the user chose with that harness's own headless mode and automatic / auto-review permission mode. Bypass-all-permissions modes are forbidden. Flags the installing agent cannot confirm with `<cli> --help` are left out and reported.
5. **Per-item limits.** Each unit of work carries its own plain-language limits (`allowed`); the harness permission mode is a safety net, not the limit. Runners never push, deploy, or work around missing credentials.
6. **Safe to overlap and retry.** One run at a time (lock), a time limit per run, a cheap pre-check that skips the agent when nothing is due or the runner is paused, and results recorded in the data file for a human to acknowledge.
7. **Removable.** `## UNINSTALL` lists the exact commands to remove every scheduler entry and runner file, and the data file records what was installed (e.g. `followUpConfig.schedulerFiles`).
