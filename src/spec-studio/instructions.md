================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: spec-studio (v2.1.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
app (inlining Marked via `window.marked`) with a colocated strict-JSON data file
(`spec-studio.js`).

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `spec-studio.html` into a repository or `.slates/` and
asked you to install it:
1. Inspect active RFCs, feature proposals, `PLAN.md` / `SPEC.md`, open design
   questions, and known risks in the codebase. Never leave placeholder text.
2. Create `spec-studio.js` beside `spec-studio.html` using strict, 2-space
   pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Patch `AGENTS.md` (create if missing) with the fenced block in
   `## AGENTS.MD BLOCK` (`activation: "on-demand"`, 1–4 lines).
4. Run `## VALIDATE` and return a clickable `file://` link to `spec-studio.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `spec-studio.html` with a newer version and asked to
"check spec-studio for updates":
1. Preserve ALL existing `decisions`, `risks`, `scope`, `guardrails`, and
   human choices (`chosenOptionId`, `humanNote`). Never reset user picks.
2. Add any missing `project.ui` or schema fields with sensible defaults.
3. Diff the `AGENTS.md` fenced block against `## AGENTS.MD BLOCK`, run
   `## VALIDATE`, and summarize what changed.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `spec-studio.html` or `spec-studio.json` into ChatGPT or
Claude Desktop (no terminal access):
1. Reply with a concise plain-English summary of your recommendations or spec.
2. End with ONE fenced ````json```` code block containing either `{ "decisions": [...] }`
   or the full JSON payload preserving `id`s so the user can click
   **Paste AI Reply** inside `spec-studio.html`.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["spec-studio"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "MyProject",
    "subtitle": "RFC & Decision Studio",
    "ownerName": "Owner",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "Spec Studio",
      "badgeText": "SS",
      "browserTabTitle": "MyProject · Spec Studio",
      "accentColor": "#4f46e5",
      "sidebarColor": "",
      "surfaceTint": "neutral",
      "defaultMode": "system",
      "density": "comfortable",
      "faviconColor": "#4f46e5"
    }
  },
  "overview": {
    "specTitle": "Feature or Architecture RFC Title",
    "status": "draft",
    "targetRelease": "v1.0.0",
    "headline": "One-sentence summary of what we are designing.",
    "summary": "Background, user goal, and non-goals."
  },
  "decisions": [
    {
      "id": "DEC-01",
      "area": "Architecture",
      "question": "Specific design question to lock down?",
      "status": "open",
      "chosenOptionId": "",
      "recommendedOptionId": "OPT-A",
      "context": "Why this decision matters.",
      "humanNote": "",
      "options": [
        {
          "id": "OPT-A",
          "title": "Option title",
          "effort": "S",
          "summary": "How this option works.",
          "pros": ["Fast to ship"],
          "cons": ["Higher memory usage"]
        }
      ]
    }
  ],
  "risks": [
    {
      "id": "RSK-01",
      "title": "Concrete risk or edge case",
      "severity": "high",
      "likelihood": "medium",
      "status": "open",
      "mitigation": "How we prevent or detect it."
    }
  ],
  "scope": {
    "in": ["Must-have deliverable 1"],
    "out": ["Explicit non-goal 1"]
  },
  "guardrails": [
    {
      "id": "GR-01",
      "area": "Reliability",
      "rule": "Hard constraint the implementation must preserve",
      "why": "Reason this rule exists."
    }
  ]
};
```

Allowed enums:
- `overview.status`: `"draft"` | `"in-review"` | `"locked"` | `"implemented"`
- `decisions[].status`: `"open"` | `"decided"` | `"deferred"`
- `decisions[].options[].effort`: `"XS"` | `"S"` | `"M"` | `"L"` | `"XL"`
- `risks[].severity` / `likelihood`: `"low"` | `"medium"` | `"high"` | `"critical"`
- `risks[].status`: `"open"` | `"mitigated"` | `"accepted"`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:spec-studio:start -->
- **Spec & Decision Studio** (`spec-studio.html` / `spec-studio.js`): On-demand design/RFC decision ledger. Read `spec-studio.js` before implementing major features or resolving open RFC questions; record locked choices/risks and validate JSON. Full schema lives in `spec-studio.html` (`#llm-install-instructions`).
<!-- agent-slate:spec-studio:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `spec-studio.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("spec-studio.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); const ids=new Set(); for(const dec of d.decisions||[]){ if(ids.has(dec.id)) throw new Error("Duplicate decision: "+dec.id); ids.add(dec.id); const opts=new Set((dec.options||[]).map(o=>o.id)); if(dec.chosenOptionId && !opts.has(dec.chosenOptionId)) throw new Error(dec.id+" unknown chosenOptionId: "+dec.chosenOptionId); } console.log("spec-studio.js valid ("+ids.size+" decisions)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `spec-studio.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **Marked 18.4.0**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.marked`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:spec-studio:start --> ... <!-- agent-slate:spec-studio:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `spec-studio.js` and `spec-studio.html`.
================================================================================
