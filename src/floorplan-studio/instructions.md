================================================================================
  AGENT SLATE — SELF-INSTALL, UPGRADE & OPERATING INSTRUCTIONS
  SPEC VERSION: 1.0 | SLATE: floorplan-studio (v2.1.0)
================================================================================

This file is an **Agent Slate** (Spec v1.0): an offline-safe, single-file HTML
mini-app (inlining Rough.js via `window.rough`) with a colocated strict-JSON
data file (`floorplan-studio.js`) built for both **ChatGPT / Claude Desktop**
and **coding agents**.

--------------------------------------------------------------------------------
## INSTALL
--------------------------------------------------------------------------------
If the user dropped `floorplan-studio.html` into a directory and asked you to
populate or install it:
1. Inspect any room dimensions, door/window locations, furniture measurements,
   or layout notes provided by the user or in the workspace.
2. Create `floorplan-studio.js` beside `floorplan-studio.html` using strict,
   2-space pretty-printed JSON inside the envelope shown in `## SCHEMA`.
3. Patch `AGENTS.md` (if in a repo) with the fenced block in `## AGENTS.MD BLOCK`.
4. Run `## VALIDATE` and return a clickable `file://` link to `floorplan-studio.html`.

--------------------------------------------------------------------------------
## UPGRADE
--------------------------------------------------------------------------------
If the user replaced `floorplan-studio.html` with a newer version:
1. **Preserve** ALL existing user data: `layouts`, nested `items` (including
   coordinates, dimensions, rotations, `locked` states, and `note`s),
   `openings`, room dimensions (`roomWidth`, `roomDepth`), `guardrails`, and
   `project.ui`.
2. Add any missing `project.ui` or schema defaults without deleting or
   overwriting user entries.
3. Diff `AGENTS.md` against `## AGENTS.MD BLOCK`, run `## VALIDATE`, and summarize.

--------------------------------------------------------------------------------
## CHAT APP MODE
--------------------------------------------------------------------------------
If the user uploaded `floorplan-studio.html` or `floorplan-studio.json` into
ChatGPT or Claude Desktop (no terminal access):
1. Do NOT ask them to run shell commands or edit `AGENTS.md`.
2. Respect `locked: true` furniture coordinates—never move locked pieces unless
   asked—and keep all movable furniture inside `roomWidth x roomDepth` with
   clear 30 in (2.5 ft) walkways and unobstructed door swings.
3. End with ONE fenced ````json```` code block containing `{ "layouts": [...] }`
   (preserving matching layout and item `id`s) or a full payload so the user
   can click **Paste AI Reply** inside the browser app.

--------------------------------------------------------------------------------
## SCHEMA
--------------------------------------------------------------------------------
```js
(window.__AGENT_SLATES__ ||= {})["floorplan-studio"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "Sunlit Living & Studio",
    "subtitle": "18' x 14' Open Living Room · WFH & Guest Layouts",
    "roomWidth": 18,
    "roomDepth": 14,
    "unit": "ft",
    "activeLayoutId": "LAY-A",
    "updatedAt": "2026-12-01T00:00:00Z",
    "updatedBy": "claude",
    "ui": {
      "title": "Floorplan Sketchpad",
      "badgeText": "FP",
      "browserTabTitle": "Floorplan Sketchpad · Room & Furniture Studio",
      "accentColor": "#2563eb",
      "surfaceTint": "warm",
      "defaultMode": "light",
      "density": "comfortable",
      "faviconColor": "#2563eb"
    }
  },
  "openings": [
    {
      "id": "OP-DOOR-ENTRY",
      "kind": "door",
      "wall": "west",
      "offset": 1.5,
      "width": 3.0,
      "swing": "in-right",
      "label": "Entry Door"
    },
    {
      "id": "OP-WIN-1",
      "kind": "window",
      "wall": "south",
      "offset": 3.0,
      "width": 5.5,
      "label": "South Picture Window"
    }
  ],
  "layouts": [
    {
      "id": "LAY-A",
      "name": "Layout A: WFH & Relax",
      "description": "Quiet north-wall desk facing side light with open south lounge.",
      "items": [
        {
          "id": "FURN-01",
          "name": "3-Seat Linen Sofa",
          "kind": "sofa",
          "x": 4.5,
          "y": 10.2,
          "w": 7.0,
          "h": 3.0,
          "rot": 180,
          "color": "#2563eb",
          "locked": false,
          "isFloor": false,
          "note": "Faces into room with 1 ft curtain clearance."
        }
      ]
    }
  ],
  "guardrails": [
    "Keep at least 30 in (2.5 ft) of clear walkway between major furniture and doors.",
    "Never place solid furniture inside door swing arcs."
  ]
};
```

Allowed enums:
- `openings[].kind`: `"door"` | `"window"`
- `openings[].wall`: `"north"` | `"south"` | `"east"` | `"west"`
- `openings[].swing`: `"in-left"` | `"in-right"` | `"out-left"` | `"out-right"`
- `layouts[].items[].kind`: `"sofa"` | `"desk"` | `"dining"` | `"bed"` | `"armchair"` | `"bookshelf"` | `"table"` | `"rug"` | `"plant"`
- `layouts[].items[].rot`: `0` | `90` | `180` | `270`
- `project.ui.surfaceTint`: `"neutral"` | `"warm"` | `"cool"` | `"obsidian"`
- `project.ui.defaultMode`: `"system"` | `"light"` | `"dark"`
- `project.ui.density`: `"comfortable"` | `"compact"`

--------------------------------------------------------------------------------
## AGENTS.MD BLOCK
--------------------------------------------------------------------------------
<!-- agent-slate:floorplan-studio:start -->
- **Room & Floorplan Sketchpad** (`floorplan-studio.html` / `floorplan-studio.js`): On-demand 2D room & furniture layout studio. Read `floorplan-studio.js` when optimizing traffic flow, checking furniture fit, or generating alternate layouts; preserve `locked` coordinates and IDs and run JSON validation. Full schema lives in `floorplan-studio.html` (`#llm-install-instructions`).
<!-- agent-slate:floorplan-studio:end -->

--------------------------------------------------------------------------------
## VALIDATE
--------------------------------------------------------------------------------
Run from the directory containing `floorplan-studio.js`:

```bash
node -e 'const fs=require("fs"),r=fs.readFileSync("floorplan-studio.js","utf8"); const d=JSON.parse(r.replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/,"").replace(/;\s*$/,"")); if(!(d.project&&d.project.roomWidth>0&&d.project.roomDepth>0)) throw new Error("Missing room dimensions"); const ls=d.layouts||[]; if(!ls.length) throw new Error("No layouts found"); console.log("floorplan-studio.js valid ("+d.project.roomWidth+"x"+d.project.roomDepth+" ft, "+ls.length+" layouts)");'
```

--------------------------------------------------------------------------------
## DIRECT EDITING (STANDALONE HTML)
--------------------------------------------------------------------------------
If you received this standalone `floorplan-studio.html` without `src/` or build tools:
- Do NOT read or modify lines inside `<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->`
  (this holds minified **Rough.js 4.6.6**, verified by SHA-256 in `#agent-slate-manifest`, exposing `window.rough`).
- Edit CSS directly inside `<!-- agent-slate:styles:start --> ... <!-- agent-slate:styles:end -->`.
- Edit markup directly inside `<!-- agent-slate:body:start --> ... <!-- agent-slate:body:end -->`.
- Edit application JS directly inside `<!-- agent-slate:app:start --> ... <!-- agent-slate:app:end -->`.

--------------------------------------------------------------------------------
## UNINSTALL
--------------------------------------------------------------------------------
1. Remove the `<!-- agent-slate:floorplan-studio:start --> ... <!-- agent-slate:floorplan-studio:end -->` block from `AGENTS.md`.
2. Confirm with the user before deleting or archiving `floorplan-studio.js` and `floorplan-studio.html`.
================================================================================
