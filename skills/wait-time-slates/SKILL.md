---
name: wait-time-slates
description: Turn multi-minute agent runs (builds, migrations, full test suites, deep codebase refactors) into engaging, productive human wait time by seeding an interactive `codebase-quiz` or `wait-puzzle` Agent Slate and giving the user a clickable `file://` link before starting the heavy work.
---

# Wait-Time Slates (`codebase-quiz` & `wait-puzzle`)

When you are about to run a slow task that takes **more than ~2 minutes** (large test suite, multi-file refactor, migration, long build/indexing job, or subagent swarm), seed a wait-time Agent Slate **before** launching the blocking command and immediately present the clickable `file://` link to the user.

This lets the human either:
- **Stay calibrated with the codebase (`codebase-quiz`)** — review 4–8 project-specific questions anchored to the files you are about to modify (`sourceRef`), and flag assumptions right in the browser while you work.
- **Take a crisp mental break (`wait-puzzle`)** — play a custom 100%-solvable Connections board, 5-letter dev Word Drop, or Logic Riddle tailored to what they enjoy.

---

## Which Slate to Seed

| Situation | Use | Output Files |
|---|---|---|
| Complex refactor, unfamiliar module, security/architecture change, or user wants to review/steer assumptions | `codebase-quiz` | `<dir>/codebase-quiz.js` (+ `.html`) |
| Routine heavy build/test/lint/CI wait, or user wants a lighthearted puzzle break | `wait-puzzle` | `<dir>/wait-puzzle.js` (+ `.html`) |

Both slates already live in this repository under `slates/codebase-quiz.html` and `slates/wait-puzzle.html`.

---

## Step 1: Prepare a Strict JSON Payload

### Option A — `codebase-quiz` payload schema
Inspect 3–6 real files you are touching (`sourceRef: "path/to/file.ts:line"`) and generate grounded questions:

```json
{
  "schemaVersion": "1.0",
  "project": {
    "name": "Your Repo Name",
    "subtitle": "Stay in sync while your agent works",
    "ownerName": "Engineer",
    "updatedBy": "coding-agent"
  },
  "agentRun": {
    "taskTitle": "Short description of the >2m task running now",
    "branch": "feat/your-branch",
    "status": "running",
    "filesInScope": ["src/path/a.ts", "src/path/b.ts"]
  },
  "questions": [
    {
      "id": "Q-01",
      "topic": "Current Task",
      "format": "multiple-choice",
      "difficulty": "medium",
      "prompt": "Grounded question referencing real repo behavior...",
      "codeSnippet": "",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 1,
      "explanation": "Why Option B is right, referencing real invariants.",
      "sourceRef": "src/path/a.ts:42",
      "flagged": false,
      "flagNote": "",
      "flagResolved": false
    }
  ]
}
```

Questions may also carry an optional structured `visual` diagram (`{ "kind": "diagram", "nodes": [...], "edges": [...], "groups": [...] }` or `{ "kind": "ascii", "text": "..." }`), plus `explanationVisual` and `optionVisuals`; the slate draws them itself. The human can press **I don't know** on a question, which writes `answers[id] = { "chosenIndex": null, "correct": false, "unknown": true }` and adds the question to the top-level `learnList`. When updating an existing `codebase-quiz.js`, preserve `answers` and `learnList` exactly. Full field reference and a `## VALIDATE` command live in `slates/codebase-quiz.html` (`#llm-install-instructions`).

### Option B — `wait-puzzle` payload schema
Generate at least one of `connections` (4 groups × 4 **unique** strings, zero case-insensitive overlap), `words` (5 uppercase `A-Z` letters), or `riddles`:

```json
{
  "schemaVersion": "1.0",
  "project": {
    "name": "Idle Break · Custom Pack",
    "subtitle": "Fresh puzzles while your agent runs",
    "updatedBy": "coding-agent"
  },
  "agentTask": {
    "title": "Running full integration suite & migration checks",
    "detail": "Hold tight — enjoy a solvable pack while I work.",
    "status": "running",
    "etaMinutes": 5
  },
  "connections": [
    {
      "id": "CONN-01",
      "title": "Repo & Coffee Break",
      "groups": [
        { "tier": 1, "category": "Git Commands", "items": ["STASH", "REBASE", "BISECT", "CHERRY-PICK"] },
        { "tier": 2, "category": "Espresso Station", "items": ["PORTAFILTER", "TAMPER", "HOPPER", "WAND"] },
        { "tier": 3, "category": "Can Be 'Headless'", "items": ["BROWSER", "CMS", "SERVER", "HORSEMAN"] },
        { "tier": 4, "category": "After 'COLD'", "items": ["START", "BOOT", "BREW", "STORAGE"] }
      ]
    }
  ],
  "words": [
    {
      "id": "WORD-01",
      "answer": "QUEUE",
      "theme": "Systems",
      "clue": "FIFO buffer absorbing async spikes."
    }
  ],
  "riddles": [
    {
      "id": "RID-01",
      "title": "No Locks",
      "prompt": "I have keys that open no locks and space without rooms. What am I?",
      "clues": ["You type on it every day."],
      "acceptedAnswers": ["keyboard", "a keyboard"],
      "explanation": "A computer keyboard."
    }
  ]
}
```

---

## Step 2: Run the Zero-Dependency Seeder CLI

Use `skills/wait-time-slates/scripts/seed-wait-slate.mjs` to validate the payload, emit the strict `window.__AGENT_SLATES__["<slate>"] = ...;` file, and optionally copy the matching `slates/<slate>.html` alongside it:

```bash
# Seed from a JSON file or stdin (`--payload -`) and copy HTML if missing
node skills/wait-time-slates/scripts/seed-wait-slate.mjs \
  --slate codebase-quiz \
  --dir .slates \
  --payload /tmp/quiz-payload.json \
  --copy-html
```

Or pipe JSON directly via stdin:

```bash
node skills/wait-time-slates/scripts/seed-wait-slate.mjs \
  --slate wait-puzzle \
  --dir .slates \
  --payload - \
  --copy-html <<'EOF'
{ ... }
EOF
```

Then validate both files if `scripts/validate-slate.mjs` is present:

```bash
node scripts/validate-slate.mjs .slates/codebase-quiz.html
```

---

## Step 3: Present to the User & Continue

Give the user:
1. A clickable `file:///.../codebase-quiz.html` (or `wait-puzzle.html`) link right before starting the slow job.
2. When the long job finishes, update `agentRun.status` / `agentTask.status` to `"done"` (preserving user `answers`, `stats`, and any `flagged` notes so their progress is never overwritten) and read any `flagNote` items if the user saved `.js` updates.
