================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: cost-compare (v1.0.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
app (inlining Chart.js via `window.Chart`) with a colocated strict-JSON data file
(`cost-compare.js`).

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `cost-compare.html` into a repository or `.slates/` and
asked you to install it:
1. Inspect billing exports, unit pricing, infrastructure costs, and usage volume
   in the workspace (or gather concrete quoted/measured rates for each choice).
   Never leave placeholder numbers unflagged.
2. Create `cost-compare.js` beside `cost-compare.html` using strict, 2-space
   pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Patch `AGENTS.md` (create if missing) with the fenced block in
   `## AGENTS.MD BLOCK` (`activation: "on-demand"`, 1–4 lines).
4. Run `## VALIDATE` and return a clickable `file://` link to `cost-compare.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `cost-compare.html` with a newer version and asked to
"check cost-compare for updates":
1. Preserve ALL existing `model`, `options`, `scenarios`, `assumptions`, and
   `project.ui` values. Never overwrite verified user figures or notes.
2. Add any missing `project.ui` or schema fields with sensible defaults.
3. Diff the `AGENTS.md` fenced block against `## AGENTS.MD BLOCK`, run
   `## VALIDATE`, and summarize what changed.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `cost-compare.html` or `cost-compare.json` into ChatGPT
or Claude Desktop (no terminal access):
1. Reply with a concise plain-English financial sensitivity analysis, break-even
   check, or missing cost warning.
2. End with ONE fenced ````json```` code block containing `{ "options": [...] }`,
   `{ "scenarios": [...] }`, `{ "assumptions": [...] }`, or the full JSON payload
   preserving `id`s so the user can click **Paste AI Reply** inside `cost-compare.html`.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["cost-compare"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "Example TCO Model",
    "subtitle": "Baseline vs Candidate Option · Monthly Volume",
    "ownerName": "Owner",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-04T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "Cost Comparison",
      "badgeText": "CC",
      "browserTabTitle": "Example · Cost Comparison Studio",
      "accentColor": "#0875c7",
      "sidebarColor": "#0f172a",
      "surfaceTint": "cool",
      "defaultMode": "light",
      "density": "comfortable",
      "faviconColor": "#0875c7"
    }
  },
  "model": {
    "currency": "USD",
    "unitLabel": "1M tokens",
    "horizonMonths": 12,
    "monthlyGrowthPct": 5,
    "usageScalePct": 100,
    "baselineOptionId": "option-a",
    "recommendedOptionId": "option-b"
  },
  "options": [
    {
      "id": "option-a",
      "name": "Option A (Baseline)",
      "tagline": "Status-quo pay-per-use baseline",
      "color": "#64748b",
      "upfrontUsd": 0,
      "monthlyFixedUsd": 0,
      "monthlyVariableUsd": 10000,
      "monthlyUnits": 100000,
      "unitCostUsd": 0.1,
      "breakdown": [
        { "category": "Primary usage", "monthlyUsd": 10000, "note": "Metered at $0.10/unit" }
      ],
      "pros": ["Zero setup"],
      "cons": ["Costs scale linearly"]
    }
  ],
  "scenarios": [
    {
      "id": "SCEN-BASE",
      "name": "Current Steady State",
      "usageScalePct": 100,
      "monthlyGrowthPct": 0,
      "horizonMonths": 12,
      "note": "Flat usage over 12 months."
    }
  ],
  "assumptions": [
    {
      "id": "ASM-01",
      "topic": "Baseline pricing",
      "value": "$0.10 / unit",
      "source": "Vendor invoice",
      "confidence": "measured"
    }
  ]
};
```

Allowed enums:
- `assumptions[].confidence`: `"measured"` | `"modeled"` | `"quoted"`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:cost-compare:start -->
- **Cost Comparison Studio** (`cost-compare.html` / `cost-compare.js`): On-demand financial comparison & TCO slate. Read `cost-compare.js` before changing pricing/cost models; update `options`/`scenarios`/`assumptions` and validate JSON. Full schema lives in `cost-compare.html` (`#llm-install-instructions`).
<!-- agent-slate:cost-compare:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `cost-compare.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("cost-compare.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); const optIds=new Set(),scenIds=new Set(),asmIds=new Set(); for(const o of d.options||[]){ if(optIds.has(o.id)) throw new Error("Duplicate option: "+o.id); optIds.add(o.id); } for(const s of d.scenarios||[]){ if(scenIds.has(s.id)) throw new Error("Duplicate scenario: "+s.id); scenIds.add(s.id); } for(const a of d.assumptions||[]){ if(asmIds.has(a.id)) throw new Error("Duplicate assumption: "+a.id); asmIds.add(a.id); if(!["measured","modeled","quoted"].includes(a.confidence)) throw new Error(a.id+" invalid confidence: "+a.confidence); } console.log("cost-compare.js valid ("+optIds.size+" options, "+scenIds.size+" scenarios, "+asmIds.size+" assumptions)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `cost-compare.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **Chart.js 4.6.2**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.Chart`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:cost-compare:start --> ... <!-- agent-slate:cost-compare:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `cost-compare.js` and `cost-compare.html`.
================================================================================
