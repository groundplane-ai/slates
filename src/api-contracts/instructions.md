================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: api-contracts (v3.1.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
app (inlining Cytoscape.js via `window.cytoscape`) with a colocated strict-JSON
data file (`api-contracts.js`).

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `api-contracts.html` into a repository or `.slates/` and
asked you to install it:
1. Inspect OpenAPI/Swagger specs, REST route handlers, webhook schemas, event
   bus payloads, generated SDK types, and downstream consumers in the codebase.
   Never leave placeholder text.
2. Create `api-contracts.js` beside `api-contracts.html` using strict, 2-space
   pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Patch `AGENTS.md` (create if missing) with the fenced block in
   `## AGENTS.MD BLOCK` (`activation: "on-demand"`, 1–4 lines).
4. Run `## VALIDATE` and return a clickable `file://` link to `api-contracts.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `api-contracts.html` with a newer version and asked to
"check api-contracts for updates":
1. **Preserve** ALL existing `endpoints`, `breakingLog`, `guardrails`, and
   human annotations (`status`, `humanNote`, `notified`, `project.ui`). Never
   reset or overwrite user choices or notes.
2. Add any missing `project.ui` or schema fields with sensible defaults.
3. Diff the `AGENTS.md` fenced block against `## AGENTS.MD BLOCK`, run
   `## VALIDATE`, and summarize what changed.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `api-contracts.html` or `api-contracts.json` into ChatGPT
or Claude Desktop (no terminal access):
1. Reply with a concise plain-English summary of contract drift, breaking risks,
   or recommended SDK updates.
2. End with ONE fenced ````json```` code block containing either
   `{ "endpoints": [...], "breakingLog": [...] }` or the full JSON payload
   preserving `id`s so the user can click **Paste AI Reply** inside
   `api-contracts.html`.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["api-contracts"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "MyProject",
    "subtitle": "Core API & Webhook Contracts · OpenAPI 3.1",
    "ownerName": "Owner",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "API Contracts",
      "badgeText": "AC",
      "browserTabTitle": "MyProject · API Contracts",
      "accentColor": "#0f766e",
      "sidebarColor": "#0e1d1d",
      "surfaceTint": "cool",
      "defaultMode": "light",
      "density": "comfortable",
      "faviconColor": "#0f766e"
    }
  },
  "endpoints": [
    {
      "id": "EP-01",
      "method": "POST",
      "path": "/v2/invoices",
      "kind": "REST",
      "version": "v2.4",
      "status": "sdk-drift",
      "consumers": ["web-dashboard", "sdk-ts", "billing-cli"],
      "requestSchema": {
        "customerId": "string (uuid)",
        "currency": "string (ISO-4217)",
        "lineItems": [{ "sku": "string", "qty": "integer", "unitAmount": "integer" }]
      },
      "responseSchema": {
        "id": "string (inv_...)",
        "status": "draft | open | paid",
        "totalMinor": "integer"
      },
      "diffNote": "Server added optional idempotencyKey header; sdk-ts v2.3 types missing field.",
      "humanNote": ""
    }
  ],
  "breakingLog": [
    {
      "id": "BRK-01",
      "endpointId": "EP-01",
      "date": "2026-12-15",
      "change": "Removed legacy string amount field in favor of totalMinor integer cents.",
      "migrationWindow": "2026-12-15 to 2027-02-01",
      "notified": false
    }
  ],
  "guardrails": [
    {
      "id": "GR-01",
      "area": "Versioning",
      "rule": "Never remove or rename response fields without a 60-day deprecation window.",
      "why": "Protects typed SDKs and external webhook consumers from silent deserialization failures."
    }
  ]
};
```

Allowed enums:
- `endpoints[].kind`: `"REST"` | `"Webhook"` | `"Event"`
- `endpoints[].status`: `"synced"` | `"sdk-drift"` | `"breaking-pending"`
- `breakingLog[].notified`: `true` | `false`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:api-contracts:start -->
- **API & Contract Diff Explorer** (`api-contracts.html` / `api-contracts.js`): On-demand REST/Webhook/Event contract ledger. Read `api-contracts.js` before modifying API routes, event schemas, or SDK types; record drift, breaking windows, and validate JSON (`api-contracts.html` `#llm-install-instructions`).
<!-- agent-slate:api-contracts:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `api-contracts.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("api-contracts.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); const ids=new Set(); for(const ep of d.endpoints||[]){ if(ids.has(ep.id)) throw new Error("Duplicate endpoint: "+ep.id); ids.add(ep.id); } for(const b of d.breakingLog||[]){ if(b.endpointId && !ids.has(b.endpointId)) throw new Error(b.id+" unknown endpointId: "+b.endpointId); } console.log("api-contracts.js valid ("+ids.size+" contracts)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `api-contracts.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **Cytoscape.js 3.35.0**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.cytoscape`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:api-contracts:start --> ... <!-- agent-slate:api-contracts:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `api-contracts.js` and `api-contracts.html`.
================================================================================
