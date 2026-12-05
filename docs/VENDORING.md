# Authoring & Editing Vendored Agent Slates

> **TL;DR:** Zero-dependency vanilla HTML/CSS/Canvas/SVG remains the recommended default for Agent Slates. When a slate genuinely benefits from a heavyweight library (**D3.js**, **Rough.js**, **Chart.js**, **Marked**, **Cytoscape.js**, **Matter.js**, **Three.js**), inline its CSP-safe UMD/IIFE bundle via `scripts/pack-slate.mjs` so the output stays **1 single offline `.html` file** that is **still directly editable by any LLM without `src/` or build tools**.

---

## 1. Zero-Dep vs. Vendored: When to Inline a Library

| Use Case | Recommended Approach |
|---|---|
| Forms, tables, Kanban boards, filters, cards, custom themes | **Zero-Dep** (`starter-slate.html` pattern) |
| Custom spatial views, floorplans, treemaps, Sankey, audio SFX, micro-games | **Zero-Dep** native 2D `<canvas>`, WebGL 1.0, inline SVG, Web Audio |
| Physics force-directed graphs + zoom behaviors, hand-drawn sketch aesthetic, rich multi-series statistical charts, GFM Markdown spec compilation, compound graph theory layouts | **Vendored** single-file bundle inlined with `pack-slate.mjs` |

---

## 2. Author Workflow (Split Source + `pack-slate.mjs`)

Instead of pasting 200 KB of minified code into a raw `.html` file by hand:

1. **Unpack or scaffold a split source directory:**
   ```bash
   node scripts/pack-slate.mjs --unpack slates/my-slate.html --out src/my-slate
   # or for a brand new slate:
   node scripts/pack-slate.mjs --init src/my-slate --id my-slate --name "My Slate"
   ```
2. **Add a genuine upstream browser bundle under `src/<id>/vendor/`:**
   Never ask an LLM to generate or type minified library code from memory. Use the `pack-slate.mjs` CLI to copy a local UMD/IIFE file or fetch an npm package cleanly:
   ```bash
   # Option A — Copy an already-downloaded/local browser bundle and auto-register manifest.json
   node scripts/pack-slate.mjs --add-vendor-file src/my-slate \
     --file ./node_modules/roughjs/bundled/rough.js \
     --name roughjs --version 4.6.6 --license MIT --global rough

   # Option B — Fetch a UMD/IIFE bundle directly from npm (requires network at build time)
   node scripts/pack-slate.mjs --add-vendor src/my-slate --pkg roughjs@4.6.6 --global rough

   # Option C — Author-time tree-shaken esbuild bundle (e.g. only d3-force + d3-zoom)
   node scripts/pack-slate.mjs --add-vendor src/my-graph --pkg d3@7 \
     --global __SLATE_D3__ --tree-shake 'export * from "d3-force"; export * from "d3-zoom"; export * from "d3-selection";'
   ```
   ```text
   src/my-slate/
   ├── manifest.json
   ├── instructions.md
   ├── styles.css
   ├── body.html
   ├── app.js
   ├── meta.json
   └── vendor/
       └── rough.js
   ```
3. **Declare `"vendor"` in `src/<id>/manifest.json`:**
   ```json
   "vendor": [
     {
       "name": "roughjs",
       "version": "4.6.6",
       "license": "MIT",
       "global": "rough",
       "file": "rough.js"
     }
   ]
   ```
   *(You do not need to compute `bytes` or `sha256` manually — `pack-slate.mjs` computes and stamps both automatically.)*
4. **Pack & validate into a single standalone `.html` file:**
   ```bash
   node scripts/pack-slate.mjs src/my-slate --out slates/my-slate.html
   ```
   The packer automatically:
   - Escapes any literal `</script` inside the vendor bundle and computes SHA-256 over the canonicalized script.
   - Stamps `bytes` and `sha256` into `#agent-slate-manifest`.
   - Keeps `styles.css`, `body.html`, and `app.js` **100% readable and unminified**.
   - Wraps every section in explicit HTML zone fences (`<!-- agent-slate:styles:start -->`, `<!-- agent-slate:body:start -->`, `<!-- agent-slate:vendor:start -->`, `<!-- agent-slate:app:start -->`).
   - Runs `scripts/validate-slate.mjs` to confirm CSP compliance, syntax, SHA-256 match, placement, and the `600 KB` soft budget.

---

## 3. Direct-Edit-by-LLM Compatibility (When Sharing Just One `.html` File)

Suppose User A sends User B `floorplan-studio.html` over Slack or email. User B has **only that `.html` file** (no `src/`, no `pack-slate.mjs`, no Node tooling) and asks their LLM: *"Change the sketch wall ink color to navy and add a Piano furniture item."*

Because vendored slates follow the Direct-Edit contract:
1. **Top-of-file navigation:** Lines `1–160` contain `#agent-slate-manifest` and `#llm-install-instructions` (including a `## DIRECT EDITING` guide) — User B's LLM immediately sees what library globals exist (e.g. `window.rough`) and which markers to jump to.
2. **Bounded vendor zone:** All minified code lives inside:
   ```html
   <!-- agent-slate:vendor:start -->
   <!-- READ-ONLY VENDORED LIBRARIES (DO NOT EDIT — verified by SHA-256 in #agent-slate-manifest).
        Skip straight to "agent-slate:app:start" to edit this slate's application logic. -->
     <script data-vendor="..." ...>...</script>
   <!-- agent-slate:vendor:end -->
   ```
   The LLM simply reads `<head>` up to `#llm-install-instructions`, greps for `agent-slate:styles:start`, `agent-slate:body:start`, and `agent-slate:app:start`, and **never loads the minified vendor lines into context**.
3. **Scoped hashes:** `sha256` covers **only** `<script data-vendor="...">` blocks—never CSS, HTML, or `app.js`. Editing styles, layout, or app code directly in `.html` keeps `validate-slate.mjs` 100% green (`PASS`).
4. **Upgrade back to split sources anytime:** Even after User B directly edits the standalone `.html`, running `node scripts/pack-slate.mjs --unpack edited.html --out src/edited` peels `<script data-vendor="...">` back out cleanly into `vendor/` while preserving all of User B's CSS/HTML/JS edits.

---

## 4. Tree-Shaking Large Packages with `esbuild` (Build-Time Only)

When a full UMD package is heavier than needed (e.g. `three.min.js` at ~650 KB when you only need core rendering, or `d3` when you only use `d3-force` + `d3-zoom`), bundle only the required entrypoints into an author-time IIFE before running `pack-slate.mjs`:

```bash
# Example: author-time D3 subset (~35 KB minified instead of ~280 KB full D3)
npx esbuild --bundle --minify --format=iife --global-name=__SLATE_D3__ \
  --outfile=src/my-graph/vendor/d3-graph.min.js \
  <(echo 'export * from "d3-force"; export * from "d3-zoom"; export * from "d3-selection";')
```

Notice end users still need **zero** `npm install` or bundler — only a single `.html` file.

---

## 5. Compatibility Matrix & Showcase Examples

| Library | CSP Safe Offline? | Repo Example Slate | Where to Use |
|---|---|---|---|
| **Rough.js** (`roughjs`) | Yes (~28 KB) | [`slates/floorplan-studio.html`](../slates/floorplan-studio.html) (`v2.1.0`) | Hand-drawn sketch mode toggle on interactive 2D `<canvas>` |
| **Marked** (`marked`) | Yes (~57 KB) | [`slates/spec-studio.html`](../slates/spec-studio.html) (`v2.1.0`) | Safe Markdown rendering (raw HTML escaped, non-navigating links) + live preview |
| **Chart.js** (`chart.js`) | Yes (~208 KB) | [`slates/eval-scorecard.html`](../slates/eval-scorecard.html) (`v3.1.0`) | Interactive Pareto scatter, grouped suite bar, & radar charts |
| **D3.js** (`d3`) | Yes (~275 KB, or ~35 KB subset) | [`slates/adr-atlas.html`](../slates/adr-atlas.html) (`v4.1.0`) | `d3.forceSimulation` auto-layout/live springs + `d3.zoom` canvas controller |
| **Cytoscape.js** (`cytoscape`) | Yes (~433 KB) | [`slates/api-contracts.html`](../slates/api-contracts.html) (`v3.1.0`) | Graph layouts (`breadthfirst`/`concentric`/`cose`/`circle`), blast radius & PNG export |
| **Matter.js** | Yes (~87 KB) | — | 2D rigid-body physics games, simulations, wait-time toys |
| **Three.js** | Yes (~650 KB full, smaller custom) | — | 3D scenes & shaders (keep total `< 600 KB` via pruning/minification) |
| **KaTeX / Mermaid** | Needs care | — | KaTeX needs fonts base64-inlined; full Mermaid is ~2.5 MB+ (too heavy for compact slates) |

Each vendored showcase slate above (and `docs/index.html`) also includes a one-click **`✨ Remix with AI`** prompt button that emits the exact direct-edit instructions and zone fence markers so a single shared `.html` file remains trivial to tweak without `src/`.
