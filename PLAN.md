# Agent Slates — Plan & Roadmap

This plan captures the strategy for turning the proven `status-tracker.html` pattern into a clean, shareable ecosystem of **Agent Slates**: single-file, self-installing HTML apps for coding agents.

---

## Vision

Make it effortless for any developer or team to:
1. **Drop** a single `.html` slate into a repository and let any coding agent (Claude Code, Codex, Antigravity, Cursor) install, maintain, and upgrade it.
2. **Create** new custom slates in minutes from a copyable starter template (`starter-slate.html`) — either by hand or by asking a coding agent to generate one.
3. **Share** slates safely as standalone `.html` files (zero dependencies, `connect-src 'none'` offline CSP, built-in Demo Mode preview, machine-readable manifest).
4. **Compose** multiple slates in one repo cleanly (`.slates/` directory, shared `workspace.js` branding, lean `on-demand` `AGENTS.md` indexing, and an optional `slate-hub.html` launcher).

---

## Phased Delivery Roadmap

### Phase 1 — Foundation & Reference Slate *(Current Milestone)*
- [x] Finalize naming (**Agent Slates**, folder `.slates/` / repo `agent-slates`).
- [x] Write **Agent Slates v1 Specification** (`SPEC.md` + `docs/VENDORING.md`).
- [x] Extract reusable **`starter-slate.html`** (updated to v1.6.0: Linear Quiet shell + builder guidance covering Consumer Mini-App / Canvas / WebGL / SVG / Wait-Time / Vendored-Lib archetypes, `⌘K` Command Palette + `✨ Remix with AI` direct-edit prompt, native `? Tour` 6-step spotlight help tour, **"What Changed Since My Last Visit"** session diff banner + `✦ New`/`✦ Updated` badges, collapsible `Agent Prompt Studio` drawer, ChatGPT/Claude Desktop `Chat App` mode + `Paste AI Reply`, smart `localStorage` draft persistence, `project.ui` JSON theme customization, and 3-tier direct `Save <id>.js`).
- [x] **Rebuild `slates/adr-atlas.html` (`v4.1.0`)** onto Linear Quiet + vendored D3.js `forceSimulation` + `d3.zoom`, blast-radius spotlighting, `✨ Remix with AI`, and session diffing.
- [x] Ship zero-dependency **`scripts/validate-slate.mjs`** to validate both `.html` slates and `.js` data files.

### Phase 2 — Core Suite & Multi-Slate Ergonomics
- [x] **All 33 Domain Slates Built across Tiers 1–6 (`slates/*.html`)**:
  - **Tier 1 (Core Engineering)**: `status-tracker.html` (`v2.4.0`, optional follow-up runner), `adr-atlas.html` (`v4.1.0`, vendored **D3.js** `forceSimulation` + `d3.zoom`), `spec-studio.html` (`v2.1.0`, vendored **Marked** GFM rendering), `audit-board.html` (`v2.1.0`, Canvas severity treemap), `rollout-tracker.html` (`v1.0.0`).
  - **Tier 2 (Visual, QA & Reviews)**: `ui-review.html` (`v2.0.0`, Canvas pin/box annotations + 2× pixel loupe), `review-deck.html` (`v1.0.0`), `qa-matrix.html` (`v1.0.0`), `eval-scorecard.html` (`v3.1.0`, vendored **Chart.js** Pareto/Bars/Radar suite).
  - **Tier 3 (Operations, Contracts & Meta)**: `incidents.html` (`v1.0.0`), `api-contracts.html` (`v3.1.0`, vendored **Cytoscape.js** blast-radius graph), `deps-radar.html` (`v1.0.0`), `slate-hub.html` (`v2.0.0`, full 32-slate Catalog Quick-Add + Vendored badges).
  - **Tier 4 (Consumer & Creator Mini-Apps)**: `decision-matrix.html` (`v2.0.0`), `trip-slate.html` (`v3.0.0`, Canvas route map + day scrubber), `study-slate.html` (`v3.0.0`, Canvas constellation graph + Web Audio focus chimes), `content-studio.html` (`v2.0.0`), `pipeline-slate.html` (`v2.0.0`), `goal-slate.html` (`v2.0.0`).
  - **Tier 5 (Everyday Life Non-Dev Mini-Apps)**: `meal-slate.html` (`v3.0.0`, Canvas macro/budget bars + Web Audio prep timers), `reno-slate.html` (`v2.0.0`), `event-slate.html` (`v3.0.0`, drag/assign Canvas ballroom floorplan), `wellness-slate.html` (`v3.0.0`, clickable soreness body map + Web Audio interval timer + PR sparklines), `budget-slate.html` (`v3.0.0`, animated Canvas Cashflow Sankey + 12-mo runway), `home-hunt.html` (`v2.0.0`), `book-vault.html` (`v2.0.0`), `gift-slate.html` (`v2.0.0`), `garden-slate.html` (`v3.0.0`, Canvas 6AM–8PM Sun-Arc simulator), `family-care.html` (`v2.0.0`).
  - **Tier 6 (Interactive Canvas, WebGL & Wait-Time Slates)**: `floorplan-studio.html` (`v2.1.0`, Canvas + vendored **Rough.js** Sketch/Blueprint toggle), `orbit-arcade.html` (`v1.0.0`, WebGL shader + 2D physics game & Level Lab), `wait-puzzle.html` (`v1.0.0`, LLM-seeded wait-time Connections / Word Drop / Riddles), `codebase-quiz.html` (`v1.1.0`, LLM-seeded project revision quizzes + human steering flags, "I don't know" To Learn list with teach-me prompts, and renderer-owned SVG diagram questions).

### Phase 3 — Authoring & Community Sharing Ergonomics
- [x] **Optional Zero-Dependency Packer (`scripts/pack-slate.mjs`)**:
  - Supports `--init`, `--unpack`, `--all`, `--add-vendor`, `--add-vendor-file`, and `--tree-shake` for bundling multi-file slate sources (`src/<id>/`, including `vendor/` SHA-256 stamping & Direct-Edit-by-LLM zone fences) into one self-contained `slates/<id>.html`.
- [x] **Static Gallery Page (`docs/index.html` + `scripts/build-gallery.mjs`)**:
  - Scans `#agent-slate-manifest` from all 34 slates (`starter-slate.html` + `slates/*.html`) to emit `docs/slates-manifest.json` and a zero-dependency, offline-CSP compliant `docs/index.html` gallery with search, filters, live Demo Preview links, downloads, install/chat prompts, and `✨ Remix` prompts.
- [x] **Wait-Time Slates Agent Skill (`skills/wait-time-slates/`)**:
  - Skill instructions (`SKILL.md`) + zero-dependency `seed-wait-slate.mjs` CLI to seed `codebase-quiz.js` or `wait-puzzle.js` cleanly before multi-minute agent runs.
- [x] **Harness Compatibility Testing (`scripts/test-harness-compat.mjs` + `docs/HARNESS-COMPATIBILITY.md`)**:
  - Automated isolated temp-repo smoke tests covering all 34 slates across Claude Code (`CLAUDE.md`), Codex CLI (`AGENTS.md`), Antigravity CLI (`GEMINI.md`), Cursor (`.cursor/rules`), ChatGPT / Claude Desktop (`extractJsonFromReply`), packer round-trips, vendored SHA-256/direct-edit verification (Suite 6), and CLI scaffolding/vendor/wait-time seeder workflows (Suite 7), wired into `.github/workflows/ci.yml`.

---

## Full Slate Catalog (Curated Candidates)

Criteria for a great Agent Slate: **stateful across sessions**, **hard to scan/triage in plain Markdown**, and **high leverage in a Human → Prompt Compiler → Agent loop**.

### Tier 1 — Core Engineering Lifecycle
| Slate | Activation | What it shows | Human → Agent Prompt Loop |
|---|---|---|---|
| **Status Tracker** (`status-tracker.html`) *(built)* | `always` | Plans, tickets, reviews, changelog, cross-agent notes, invariants | Select tickets/plans → Single / Swarm / Cross-Harness / Read-Only / Chat App prompt |
| **Architecture & ADR Atlas** (`adr-atlas.html`) *(built)* | `on-demand` | ADRs with supersede chains & review dates, interactive SVG component/boundary map, invariants, "Where does X live?" glossary | Select ADRs/components → Drift Audit, Draft Superseding ADR, Refresh Atlas, or Chat App |
| **Spec & Decision Studio** (`spec-studio.html`) *(built)* | `on-demand` | RFCs, option/tradeoff matrices, interactive clickable option cards + inline human notes + risk tracker | Pick preferred options + constraints → Compile locked-in implementation spec prompt |
| **Audit & Tech-Debt Triage** (`audit-board.html`) *(built)* | `on-demand` | Multi-dimension code/security/perf/a11y findings, module severity heatmap, accepted-risk registry with expiry dates, remediation waves | Filter P0/P1 in module → Fix wave, promote to tracker, or re-verify remediated findings |
| **Migration & Rollout Runbook** (`rollout-tracker.html`) *(built)* | `on-demand` | Multi-phase cutovers (dual-write → backfill → soak → cutover → drop), env parity (dev/stg/prod), soak evidence, rollback triggers | Pick next phase → Read-only pre-flight check or execute phase with rollback guardrails |

### Tier 2 — Visual Inspection, Testing & Reviews
| Slate | Activation | What it shows | Human → Agent Prompt Loop |
|---|---|---|---|
| **Visual / UI Review Deck** (`ui-review.html`) *(built)* | `on-demand` | Before/after screenshot sliders, responsive/theme matrices, token audit, approve/flag + inline notes | Flag screens with 1-line notes → Fix UI regressions & re-capture screenshots |
| **Guided Change Walkthrough** (`review-deck.html`) *(built)* | `on-demand` | Agent-curated walkthrough of large multi-repo diffs grouped by *intent & risk* (not alphabetical files), invariants touched, test proof per claim | Mark questions/requested changes → Address review feedback & add missing tests |
| **QA, Flake & Perf Matrix** (`qa-matrix.html`) *(built)* | `on-demand` | Requirement-to-test coverage, quarantined flaky tests + repro commands, UAT checklists, benchmark trendlines | Select gaps/flakes → Write regression tests or investigate & deflake |
| **Eval & Experiment Scorecard** (`eval-scorecard.html`) *(built)* | `on-demand` | Side-by-side prompt/model/algorithm benchmark runs (pass rate, latency, cost, input/output failure diffs) | Select failing case cluster → Analyze root cause & propose candidate fix |

### Tier 3 — Operations, Contracts & Meta
| Slate | Activation | What it shows | Human → Agent Prompt Loop |
|---|---|---|---|
| **Incident & Override Ledger** (`incidents.html`) *(built)* | `on-demand` | Postmortem timelines, 5-whys, **temporary prod overrides / feature flags with expiry alarms**, hardening follow-ups | Select expired overrides → Generate safe cleanup & verification plan |
| **API & Contract Diff Explorer** (`api-contracts.html`) *(built)* | `on-demand` | Endpoint/event/webhook schemas, breaking-change log, consumer map, OpenAPI/SDK drift flags | Select drifted endpoints → Sync OpenAPI, SDK types, and contract tests |
| **Dependency & Env-Var Radar** (`deps-radar.html`) *(built)* | `on-demand` | Polyrepo version matrix, CVE triage, deprecation countdowns, env-var / secret metadata (names & rotation dates, never values) | Select safe upgrades/CVEs → Upgrade, test, summarize breaking changes |
| **Workspace Hub** (`slate-hub.html`) *(built)* | `on-demand` | Auto-launcher discovering installed slates in `.slates/` with unified attention badges | Jump directly to whichever slate needs human decisions |

### Tier 4 — Everyday Consumer & ChatGPT / Claude Desktop Slates
| Slate | Activation | What it shows | Human → AI Prompt Loop |
|---|---|---|---|
| **Decision & Comparison Matrix** (`decision-matrix.html`) *(built)* | `on-demand` | Weighted criteria sliders (`1–10`), side-by-side matrix, pros/cons, `?` research-gap flags | Tune sliders + flag gaps → Chat App prompt → Paste AI Reply |
| **Trip & Itinerary Planner** (`trip-slate.html`) *(built)* | `on-demand` | Day-by-day timeline, budget vs. actual, hotel/flight shortlists, packing checklist | Flag rushed days or budget swaps → AI rebalances itinerary JSON |
| **Study & Research Vault** (`study-slate.html`) *(built)* | `on-demand` | Concept mastery map, flashcards (`Got it` / `Shaky` / `Missed`), source notes, open questions | Filter `Shaky` concepts → *"Quiz me and generate 3 new cards"* |
| **Content & Launch Studio** (`content-studio.html`) *(built)* | `on-demand` | Editorial board (`Idea` → `Draft` → `Ready` → `Posted`), A/B hook variants, channel repurposing | Queue ideas → *"Draft X thread + newsletter intro using Hook B"* |
| **Job Search / Freelance CRM** (`pipeline-slate.html`) *(built)* | `on-demand` | Pipeline (`Lead` → `Applied` → `Interview` → `Offer`), prep briefs, follow-up due dates | Pick a role → *"Generate interview prep questions & follow-up email"* |
| **Life Project & Goal Tracker** (`goal-slate.html`) *(built)* | `on-demand` | Milestones, budget bar, vendor/task checklist, weekly check-ins | Tick completed items + add blocker → *"Re-plan next week"* |

### Tier 5 — Everyday Life & Completely Non-Dev Slates
| Slate | Activation | What it shows | Human → AI Prompt Loop |
|---|---|---|---|
| **Meal Prep & Grocery Matrix** (`meal-slate.html`) *(built)* | `on-demand` | Weekly meal calendar, macro/calorie/prep-time rollups, pantry inventory vs. aisle-grouped shopping list | Swap two dinners + toggle pantry staples → *"Recompute grocery list & batch prep order"* |
| **Home Renovation & Contractor Hub** (`reno-slate.html`) *(built)* | `on-demand` | Room-by-room scope, quote comparison, permits/inspection gates, budget vs. actual, punch-list photos/notes | Flag over-budget line item → *"Draft follow-up questions for contractor quotes"* |
| **Event & Wedding Planner** (`event-slate.html`) *(built)* | `on-demand` | Guest list RSVP & dietary/table tracker, run-of-show timeline, vendor deposits & payment due dates | Filter pending RSVPs + tight gaps → *"Rebalance ceremony timeline & reminder messages"* |
| **Fitness, Nutrition & Habit Log** (`wellness-slate.html`) *(built)* | `on-demand` | Training blocks, weekly compliance streaks, soreness/sleep/nutrition check-ins, PR milestones | Mark missed sessions or fatigue notes → *"Adjust next week's workout volume"* |
| **Personal Cashflow & Subscription Audit** (`budget-slate.html`) *(built)* | `on-demand` | Recurring bills calendar, category caps, renewal alerts, cancel/downgrade candidates, savings goals | Flag unused subscriptions + savings target → *"Propose monthly cut plan & cancellation scripts"* |
| **Apartment / House Hunt Scorecard** (`home-hunt.html`) *(built)* | `on-demand` | Weighted neighborhood/commute/light/price scorecard, tour checklist, landlord/agent follow-ups, red-flag notes | Rate toured listings → *"Rank top 3 homes & draft tour/offer questions"* |
| **Reading Vault & Cookbook Organizer** (`book-vault.html`) *(built)* | `on-demand` | Library queue / recipe box, chapter/dish ratings, flavor/topic tags, highlights, pantry/Mood filters | Pick 3 favorite tags → *"Suggest next 5 reads (or weeknight recipes under 25 min)"* |
| **Gift Registry & Celebration Planner** (`gift-slate.html`) *(built)* | `on-demand` | Recipient gift ideas with price/status (`Idea` → `Ordered` → `Wrapped`), past gifts archive, occasion countdowns | Pick 2 recipients + budget cap → *"Brainstorm 5 thoughtful gift ideas under $60"* |
| **Garden & Houseplant Care Log** (`garden-slate.html`) *(built)* | `on-demand` | Seasonal planting grid, watering/fertilizing cadence by room/bed, light/soil notes, pest/prune log | Mark drooping leaves + light level → *"Diagnose care changes & next month's watering schedule"* |
| **Family Care & Pet Health Binder** (`family-care.html`) *(built)* | `on-demand` | Vaccination/checkup timelines, dosage/allergy cards, sitter/vet emergency sheets, refill reminders | Flag expiring meds or upcoming visit → *"Generate printable sitter brief & vet questions"* |

### Tier 6 — Interactive Canvas, WebGL & Agent Wait-Time Slates
| Slate | Activation | What it shows | Human ↔ Agent / AI Loop |
|---|---|---|---|
| **Room & Floorplan Sketchpad** (`floorplan-studio.html`) *(built)* | `on-demand` | HiDPI 2D HTML5 Canvas room layout editor with drag/resize/rotate furniture, `0.5 ft` snap, 30" clearance halos, door arcs, sunbeams & PNG export | Lock fixed furniture + Ask AI → *"Optimize traffic flow or draft alternate hosting layout"* |
| **Starlight Drift · Gravity Arcade** (`orbit-arcade.html`) *(built)* | `on-demand` | WebGL 1.0 GLSL nebula shader + 60fps 2D Canvas Newtonian gravity slingshot game with dotted trajectory preview, portals, crystals & visual Level Lab | Ask AI / Paste Reply → *"Invent 3 clever new levels or remix gravity physics"* |
| **Idle Break · Agent Wait-Time Puzzles** (`wait-puzzle.html`) *(built)* | `on-demand` | NYT-style 4×4 Connections, 5-letter Word Drop & Logic Riddles with live agent wait timer and `↻ Check Agent` `.js` hot-reload | Pre-task agent seeds custom puzzle pack into `wait-puzzle.js` while running long jobs |
| **While You Wait · Project Revision Quiz** (`codebase-quiz.html`) *(built)* | `on-demand` | Interactive project micro-quizzes (`multiple-choice`, `code-check`, `true-false`) with topic mastery & live agent run status | Answer while waiting + flag assumptions → *"Compile steering prompt back to agent"* |

---

## Key Architectural Decisions Already Locked In

1. **Strict offline CSP by default** (`connect-src 'none'`, `form-action 'none'`, `object-src 'none'`, allowing `'self' file: 'unsafe-inline' data:`): builds trust for sharing single `.html` files across teams and open source.
2. **`(window.__AGENT_SLATES__ ||= {})["<id>"] = { ... };` envelope**: eliminates CORS issues over `file://`, keeps JSON strictly parseable by a 1-line Node script, and lets `slate-hub.html` load multiple `.js` files simultaneously without global collisions.
3. **`activation: "always"` vs `"on-demand"`**: prevents `AGENTS.md` context bloat when a workspace uses 5+ slates.
4. **Built-in Demo Mode + Copy Install Prompt**: makes every `.html` slate self-demonstrating on double-click before installation.
5. **Pretty-printed JSON in `<id>.js`**: prioritizes clean git diffs and low merge-conflict friction over minification.
