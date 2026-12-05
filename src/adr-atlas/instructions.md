================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: adr-atlas (v4.1.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
app (inlining D3.js v7 via `window.d3`) with a colocated strict-JSON data file
(`adr-atlas.js`).

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `adr-atlas.html` into a repository or `.slates/` and asked
you to install it:
1. Inspect the codebase for existing ADRs (`docs/adr/`, `adr/`, RFCs), major
   services/modules (`src/`, `apps/`, `packages/`), dependency boundaries,
   architectural invariants, and key domain concepts. Never leave placeholder text.
2. Create `adr-atlas.js` beside `adr-atlas.html` using strict, 2-space
   pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Position `components[]` inside `820x420` 2D canvas coordinates grouped cleanly by
   `layer` (`Edge`, `Application`, `Domain`, `Data`).
4. Patch `AGENTS.md` (create if missing) with the fenced block in
   `## AGENTS.MD BLOCK` (`activation: "on-demand"`, 1–4 lines).
5. Run `## VALIDATE` and return a clickable `file://` link to `adr-atlas.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `adr-atlas.html` with a newer version and asked to
"check adr-atlas for updates":
1. Preserve ALL existing `adrs`, `components`, `invariants`, `glossary`, and
   human edits (`status`, `humanNote`, `note`). Never reset user notes or IDs.
2. Add any missing `project.ui` or schema v1.0 fields with sensible defaults.
3. Diff the `AGENTS.md` fenced block against `## AGENTS.MD BLOCK`, run
   `## VALIDATE`, and summarize what changed.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `adr-atlas.html` or `adr-atlas.json` into ChatGPT or
Claude Desktop (no terminal access):
1. Reply with a concise plain-English summary of architecture findings, drift
   risks, or proposed ADRs.
2. End with ONE fenced ````json```` code block containing partial or full updates
   (`{ "adrs": [...], "components": [...], "invariants": [...], "glossary": [...] }`)
   preserving `id`s so the user can click **Paste AI Reply** inside `adr-atlas.html`.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["adr-atlas"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "MyPlatform",
    "subtitle": "Modular SaaS API & Worker Architecture",
    "ownerName": "Architecture Team",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "ADR Atlas",
      "badgeText": "AA",
      "browserTabTitle": "MyPlatform · ADR Atlas",
      "accentColor": "#4f46e5",
      "sidebarColor": "#14161f",
      "surfaceTint": "cool",
      "defaultMode": "light",
      "density": "comfortable",
      "faviconColor": "#4f46e5"
    }
  },
  "adrs": [
    {
      "id": "ADR-001",
      "number": 1,
      "title": "Adopt modular monolith before extracting microservices",
      "status": "accepted",
      "date": "2026-01-15",
      "reviewBy": "2027-01-15",
      "supersedes": "",
      "supersededBy": "",
      "area": "Platform",
      "owner": "Staff Eng",
      "context": "Why this architectural decision was needed.",
      "decision": "What was decided and how it constrains implementation.",
      "consequences": "Tradeoffs, follow-on work, and operational impact.",
      "files": ["src/modules/index.ts", "packages/domain/"],
      "humanNote": ""
    }
  ],
  "components": [
    {
      "id": "edge-gw",
      "name": "Edge API Gateway",
      "layer": "Edge",
      "path": "apps/edge-gateway/",
      "owner": "Platform",
      "x": 260,
      "y": 60,
      "description": "Terminates TLS, validates JWTs, and routes traffic.",
      "dependsOn": ["api-core"],
      "allowedCallers": ["public-internet"],
      "invariants": ["INV-01"]
    }
  ],
  "invariants": [
    {
      "id": "INV-01",
      "rule": "Edge layer must never query Data layer repositories directly.",
      "severity": "must",
      "enforcedBy": "eslint-plugin-boundaries + CI arch check",
      "scope": "apps/edge-gateway/**",
      "status": "enforced",
      "note": ""
    }
  ],
  "glossary": [
    {
      "id": "GLS-01",
      "term": "Tenant Context",
      "livesIn": "packages/core/src/context/tenant.ts",
      "summary": "AsyncLocalStorage wrapper carrying verified orgId and actor permissions.",
      "relatedAdrs": ["ADR-001"]
    }
  ]
};
```

Allowed enums:
- `adrs[].status`: `"accepted"` | `"proposed"` | `"deprecated"` | `"superseded"`
- `components[].layer`: `"Edge"` | `"Application"` | `"Domain"` | `"Data"`
- `invariants[].severity`: `"must"` | `"should"`
- `invariants[].status`: `"enforced"` | `"drift"` | `"unknown"`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:adr-atlas:start -->
- **Architecture & ADR Atlas** (`adr-atlas.html` / `adr-atlas.js`): Read before major refactors, cross-boundary changes, or onboarding. Update when adding/superseding ADRs, changing component dependencies, or verifying invariants. Full schema lives in `adr-atlas.html` (`#llm-install-instructions`).
<!-- agent-slate:adr-atlas:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `adr-atlas.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("adr-atlas.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); const adrIds=new Set((d.adrs||[]).map(a=>a.id)); const cmpIds=new Set((d.components||[]).map(c=>c.id)); for(const a of d.adrs||[]){ if(a.supersedes && !adrIds.has(a.supersedes)) throw new Error(a.id+" unknown supersedes "+a.supersedes); if(a.supersededBy && !adrIds.has(a.supersededBy)) throw new Error(a.id+" unknown supersededBy "+a.supersededBy); } for(const c of d.components||[]){ for(const dep of c.dependsOn||[]) if(!cmpIds.has(dep)) throw new Error(c.id+" unknown dependsOn "+dep); } console.log("adr-atlas.js valid ("+adrIds.size+" ADRs, "+cmpIds.size+" components)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `adr-atlas.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **D3.js 7.9.2**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.d3`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:adr-atlas:start --> ... <!-- agent-slate:adr-atlas:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `adr-atlas.js` and `adr-atlas.html`.
================================================================================
