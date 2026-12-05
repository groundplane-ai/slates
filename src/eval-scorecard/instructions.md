================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: eval-scorecard (v3.1.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
app (inlining Chart.js via `window.Chart`) with a colocated strict-JSON data file
(`eval-scorecard.js`).

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `eval-scorecard.html` into a repository or `.slates/` and
asked you to install it:
1. Inspect existing prompt revisions, eval harnesses, benchmark reports, and
   known failure modes in the codebase. Never leave placeholder text.
2. Create `eval-scorecard.js` beside `eval-scorecard.html` using strict, 2-space
   pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Patch `AGENTS.md` (create if missing) with the fenced block in
   `## AGENTS.MD BLOCK` (`activation: "on-demand"`, 1–4 lines).
4. Run `## VALIDATE` and return a clickable `file://` link to `eval-scorecard.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `eval-scorecard.html` with a newer version and asked to
"check eval-scorecard for updates":
1. Preserve ALL existing `runs`, `cases`, `guardrails`, and human triage choices
   (`verdict`, `humanNote`, `project.ui`). Never reset or overwrite user notes.
2. Add any missing `project.ui` or schema fields with sensible defaults.
3. Diff the `AGENTS.md` fenced block against `## AGENTS.MD BLOCK`, run
   `## VALIDATE`, and summarize what changed.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `eval-scorecard.html` or `eval-scorecard.json` into ChatGPT
or Claude Desktop (no terminal access):
1. Reply with a concise plain-English root-cause analysis or prompt fix proposal.
2. End with ONE fenced ````json```` code block containing `{ "cases": [...] }`,
   `{ "runs": [...] }`, or the full JSON payload preserving `id`s so the user can
   click **Paste AI Reply** inside `eval-scorecard.html`.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["eval-scorecard"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "MyAIApp",
    "subtitle": "System Prompt & Tool-Calling Eval Suite",
    "ownerName": "Owner",
    "workspaceRoot": "/absolute/path/to/repo",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "Eval Scorecard",
      "badgeText": "EV",
      "browserTabTitle": "MyAIApp · Eval & Experiment Scorecard",
      "accentColor": "#7c3aed",
      "sidebarColor": "#171226",
      "surfaceTint": "cool",
      "defaultMode": "light",
      "density": "comfortable",
      "faviconColor": "#7c3aed"
    }
  },
  "runs": [
    {
      "id": "RUN-BASE",
      "name": "Baseline · Prod v1.0",
      "model": "gpt-4.1-mini",
      "promptRev": "prompt@abc123",
      "passRatePct": 78.3,
      "avgLatencyMs": 920,
      "costPer1kUsd": 1.42,
      "status": "baseline",
      "summary": "Current production prompt and tool definitions."
    }
  ],
  "cases": [
    {
      "id": "EVAL-01",
      "cluster": "Citation Grounding",
      "title": "Short descriptive eval case title",
      "inputSummary": "Summary of user prompt + retrieved context.",
      "expected": "Expected output or schema contract.",
      "baselineOut": "Baseline run output.",
      "candidateOut": "Candidate run output.",
      "verdict": "fail",
      "latencyMs": 1080,
      "humanNote": ""
    }
  ],
  "guardrails": [
    {
      "id": "GR-01",
      "area": "Safety & Policy",
      "rule": "Hard eval constraint that must hold before shipping a candidate run.",
      "why": "Reason this discipline rule exists."
    }
  ]
};
```

Allowed enums:
- `runs[].status`: `"baseline"` | `"candidate"` | `"archived"`
- `cases[].verdict`: `"pass"` | `"fail"` | `"regression"` | `"improved"`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:eval-scorecard:start -->
- **Eval & Experiment Scorecard** (`eval-scorecard.html` / `eval-scorecard.js`): On-demand AI eval & benchmark scorecard. Read `eval-scorecard.js` before editing prompts, tools, or model configs; update `runs`/`cases`, preserve human verdicts/notes, and validate JSON. Full schema lives in `eval-scorecard.html` (`#llm-install-instructions`).
<!-- agent-slate:eval-scorecard:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `eval-scorecard.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("eval-scorecard.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); const runIds=new Set(),caseIds=new Set(); for(const x of d.runs||[]){ if(runIds.has(x.id)) throw new Error("Duplicate run: "+x.id); runIds.add(x.id); } for(const c of d.cases||[]){ if(caseIds.has(c.id)) throw new Error("Duplicate case: "+c.id); caseIds.add(c.id); if(!["pass","fail","regression","improved"].includes(c.verdict)) throw new Error(c.id+" invalid verdict: "+c.verdict); } console.log("eval-scorecard.js valid ("+runIds.size+" runs, "+caseIds.size+" cases)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `eval-scorecard.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **Chart.js 4.6.2**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.Chart`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:eval-scorecard:start --> ... <!-- agent-slate:eval-scorecard:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `eval-scorecard.js` and `eval-scorecard.html`.
================================================================================
