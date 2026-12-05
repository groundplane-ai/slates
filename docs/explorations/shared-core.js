(function (global) {
  "use strict";

  function esc(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
    } catch {
      return String(iso);
    }
  }

  function fmtShortDate(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    } catch {
      return String(iso);
    }
  }

  function isActiveStatus(s) {
    return s !== "done" && s !== "canceled";
  }

  function isNeedsHuman(s) {
    return s === "needs-jed" || s === "needs-human";
  }

  function ownerLabel(data) {
    return (data && data.project && data.project.ownerName) || "Human";
  }

  function ticketPrefix(data) {
    return (data && data.project && data.project.ticketPrefix) || "TASK";
  }

  function getStatusMeta(status, owner) {
    if (isNeedsHuman(status)) {
      return { key: "needs-human", label: `Needs ${owner || "You"}`, tone: "amber" };
    }
    const map = {
      "in-progress": { key: "in-progress", label: "In Progress", tone: "indigo" },
      "in-review": { key: "in-review", label: "In Review", tone: "violet" },
      "todo": { key: "todo", label: "Todo", tone: "teal" },
      "waiting": { key: "waiting", label: "Waiting", tone: "amber" },
      "backlog": { key: "backlog", label: "Backlog", tone: "neutral" },
      "done": { key: "done", label: "Done", tone: "green" },
      "canceled": { key: "canceled", label: "Canceled", tone: "neutral" }
    };
    return map[status] || { key: status, label: status || "Unknown", tone: "neutral" };
  }

  const PLAN_STATUS_META = {
    active: { label: "Active", tone: "indigo" },
    proposed: { label: "Proposed", tone: "violet" },
    planned: { label: "Planned", tone: "teal" },
    paused: { label: "Paused", tone: "amber" },
    done: { label: "Done", tone: "green" }
  };

  const PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2, P3: 3 };

  const NOTE_CAT_META = {
    hazard: { label: "Hazard / Pitfall", tone: "red" },
    handoff: { label: "Handoff", tone: "amber" },
    decision: { label: "Decision", tone: "teal" },
    migration: { label: "Migration", tone: "violet" }
  };

  const REVIEW_STATUS_META = {
    current: { label: "Current", tone: "indigo" },
    remediated: { label: "Remediated", tone: "green" },
    superseded: { label: "Superseded", tone: "amber" },
    archived: { label: "Archived", tone: "neutral" }
  };

  const REVIEW_KIND_META = {
    comprehensive: { label: "Comprehensive", tone: "violet" },
    security: { label: "Security", tone: "red" },
    ui: { label: "UI / UX", tone: "teal" },
    architecture: { label: "Architecture", tone: "indigo" },
    performance: { label: "Performance", tone: "amber" },
    archived: { label: "Archive", tone: "neutral" }
  };

  function getInitialData() {
    return (
      (global.__AGENT_SLATES__ && global.__AGENT_SLATES__["status-tracker"]) ||
      global.STATUS_TRACKER_DATA ||
      null
    );
  }

  function parseTrackerFile(text) {
    let raw = String(text || "").trim();
    raw = raw
      .replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/, "")
      .replace(/^\s*window\.STATUS_TRACKER_DATA\s*=\s*/, "")
      .replace(/;\s*$/, "");
    return JSON.parse(raw);
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "status-tracker.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function appendTicketBlock(lines, t) {
    lines.push("");
    lines.push(`### ${t.id}: ${t.title} [${t.priority} · ${t.type} · ${t.status} · repo: ${t.repo}]`);
    if (t.legacyId) lines.push(`- **Legacy Linear ID:** ${t.legacyId}`);
    lines.push(`- **Context:** ${t.context}`);
    lines.push(`- **Next step:** ${t.nextStep}`);
    lines.push(`- **Done when:** ${t.doneWhen}`);
    if ((t.blockedBy || []).length) lines.push(`- **Blocked by:** ${t.blockedBy.join(", ")}`);
    if ((t.links || []).length) lines.push(`- **Relevant files/links:** ${t.links.join(", ")}`);
    if (t.agentNotes) lines.push(`- **Agent notes:** ${t.agentNotes}`);
  }

  function buildHarnessPrompt(data, selectedItems, opts) {
    const d = data || {};
    const options = opts || {};
    const mode = options.mode || "single";
    const includeNotes = options.includeNotes !== false;
    const extraNote = String(options.extraNote || "").trim();
    const del = options.delegateHarnesses || { codex: true, claude: true, agy: true };
    const delegateWorktree = options.delegateWorktree !== false;

    const selectedTickets = [];
    const selectedPlans = [];
    const selectedSuggestions = [];

    for (const item of selectedItems || []) {
      if (item.kind === "ticket") {
        const t = (d.tickets || []).find((x) => x.id === item.id);
        if (t) selectedTickets.push(t);
      } else if (item.kind === "plan") {
        const p = (d.plans || []).find((x) => x.id === item.id);
        if (p) selectedPlans.push(p);
      } else if (item.kind === "suggestion") {
        const s = (d.suggestions || []).find((x) => x.id === item.id);
        if (s) selectedSuggestions.push(s);
      }
    }

    const lines = [];
    const root = (d.project && d.project.workspaceRoot) || ".";
    const dataFile = root === "." ? "status-tracker.js" : root.replace(/\/$/, "") + "/status-tracker.js";
    const owner = ownerLabel(d);
    const prefix = ticketPrefix(d);
    const blockedStatus = owner.toLowerCase() === "jed" ? "needs-jed" : "needs-human";

    if (mode === "single") {
      lines.push("# Agent Work Harness — Sequential Execution");
      lines.push("");
      lines.push(`Workspace root: \`${root}\``);
      lines.push(`Status tracker data file: \`${dataFile}\``);
      lines.push("");
      lines.push("## Operating Protocol");
      lines.push("1. Read `AGENTS.md` and `status-tracker.js` first.");
      lines.push('2. Claim each ticket below by setting its `status` to `"in-progress"` and updating `agent` to your agent name in `status-tracker.js`.');
      lines.push("3. Execute the selected items in priority order, verifying with focused tests, typechecks, and diffs.");
      lines.push(`4. Before finishing, update \`status-tracker.js\`: mark completed tickets \`"done"\` (or leave \`"in-progress"\` / \`"${blockedStatus}"\` with exact next step / question in \`comments\`), add any new follow-up tickets, append to \`changelog\` if releasing, record any cross-agent learnings in \`agentNotes\`, bump \`project.updatedAt\`, and validate JSON syntax with Node.`);
      lines.push("5. Do NOT commit/push/deploy unless explicitly instructed below.");
    } else if (mode === "swarm") {
      lines.push("# Multi-Agent Swarm Harness — Parallel by Repository");
      lines.push("");
      lines.push(`Workspace root: \`${root}\``);
      lines.push(`Status tracker data file: \`${dataFile}\``);
      lines.push("");
      lines.push("## Coordinator Protocol");
      lines.push('1. Act as coordinator: read `AGENTS.md` and `status-tracker.js`, claim the selected items as `"in-progress"`, and keep write scopes strictly separated by repository/directory.');
      lines.push("2. Spawn one worker per independent repository slice below (use isolated worktrees if two items touch the same repo). Only the coordinator edits `status-tracker.js` to avoid merge conflicts.");
      lines.push("3. Verify every worker's diff and test output independently before accepting.");
      lines.push("4. Update `status-tracker.js` (`tickets`, `plans`, `changelog`, `agentNotes`, `project.updatedAt`) and validate JSON syntax before reporting back.");
    } else if (mode === "cross-harness") {
      const enabledNames = [];
      if (del.codex) enabledNames.push("Codex CLI (`codex exec`)");
      if (del.claude) enabledNames.push("Claude Code CLI (`claude -p`)");
      if (del.agy) enabledNames.push("Antigravity CLI (`agy -p`)");

      lines.push("# Cross-Harness Boss & Delegation Harness");
      lines.push("");
      lines.push(`Workspace root: \`${root}\``);
      lines.push(`Status tracker data file: \`${dataFile}\``);
      lines.push(`Enabled external worker harnesses: ${enabledNames.length ? enabledNames.join(", ") : "None selected — execute all slices yourself or enable Codex / Claude / Antigravity"}`);
      lines.push("");
      lines.push("## Role: You Are the Boss / Controller / Checker");
      lines.push("- You (the LLM receiving this prompt) own planning, slicing, write-scope safety, independent verification (diffs + tests), `status-tracker.js` updates, and final acceptance.");
      lines.push("- Never recursively invoke your own CLI as a worker (e.g., if you are Antigravity, delegate only to Codex and/or Claude; if Claude, only Codex/Antigravity; if Codex, only Claude/Antigravity).");
      lines.push("");
      lines.push("## Safe Delegation Rules (Zero Interference Guarantee)");
      lines.push('1. Read `AGENTS.md` and `status-tracker.js` first, and claim the selected items as `"in-progress"` in `status-tracker.js`. **Only you (the Boss) ever edit `status-tracker.js`.**');
      lines.push("2. Partition the selected items by repository / directory / file ownership before spawning any external harness.");
      if (delegateWorktree) {
        lines.push("3. **Delegate ONLY when write scopes are 100% disjoint** from your own active edits and from every other worker: prefer separate repositories or non-overlapping subdirectories; if two tasks touch the same repo, **require** an isolated `git worktree` (`git -C <repo> worktree add -b worker/<id> /tmp/wt-<id> HEAD`), verify its diff/tests, cleanly apply/cherry-pick onto the target branch, and remove the worktree (`git -C <repo> worktree remove /tmp/wt-<id>`).");
      } else {
        lines.push("3. **Delegate ONLY when write scopes are 100% disjoint** from your own active edits and from every other worker (separate repositories or strictly non-overlapping subdirectories/files; avoid concurrent builds in the same working tree).");
      }
      lines.push("4. **Keep tightly coupled, ambiguous, or architecture-sensitive work yourself.** Do not force delegation if there is no clean, safe split.");
      lines.push("5. **Mandatory Worker Boundaries (include verbatim in every delegated brief):**");
      lines.push("   - Own ONLY the explicitly listed directory/files; do NOT edit anything outside that scope.");
      lines.push("   - Do NOT edit `status-tracker.js` or shared root workspace configs.");
      lines.push("   - Do NOT commit, push, rebase, reset, deploy, or revert pre-existing unrelated changes.");
      lines.push("   - Run focused tests/builds for the slice and report: files changed, commands + pass/fail output, and any ambiguity or blockers.");
      if (enabledNames.length) {
        lines.push("");
        lines.push("## External Harness CLI Templates (Non-Interactive)");
        if (del.codex) {
          lines.push("```bash");
          lines.push("codex exec -C <repo-or-worktree> -s workspace-write --ephemeral -o /tmp/codex-<id>.md - <<'EOF'");
          lines.push("<focused brief with exact files, acceptance criteria, and hard boundaries>");
          lines.push("EOF");
          lines.push("```");
        }
        if (del.claude) {
          lines.push("```bash");
          lines.push("(cd <repo-or-worktree> && claude -p --permission-mode acceptEdits <<'EOF'");
          lines.push("<focused brief with exact files, acceptance criteria, and hard boundaries>");
          lines.push("EOF");
          lines.push(")");
          lines.push("```");
        }
        if (del.agy) {
          lines.push("```bash");
          lines.push('(cd <repo-or-worktree> && agy -p --mode accept-edits --disable-slash-commands "$(cat <<\'EOF\'');
          lines.push("<focused brief with exact files, acceptance criteria, and hard boundaries>");
          lines.push("EOF");
          lines.push(')")');
          lines.push("```");
        }
      }
      lines.push("");
      lines.push("## Boss Verification & Close-Out Loop");
      lines.push("1. Execute your own non-overlapping slice while delegated worker(s) run (or run sequentially if safer).");
      lines.push("2. After each external worker exits, inspect `git status` and `git diff`, verify strict write-scope adherence, and re-run focused tests/builds yourself.");
      lines.push("3. Update `status-tracker.js` (`tickets`, `plans`, `changelog`, `agentNotes`, `project.updatedAt`) and validate strict JSON syntax with Node.");
      lines.push("4. Do NOT commit, push, or deploy unless explicitly instructed below.");
    } else {
      lines.push("# Read-Only Investigation & Planning Harness");
      lines.push("");
      lines.push(`Workspace root: \`${root}\``);
      lines.push(`Status tracker data file: \`${dataFile}\``);
      lines.push("");
      lines.push("## Protocol");
      lines.push("1. Inspect the codebase, logs, and configs for the selected items below WITHOUT modifying application source code.");
      lines.push(`2. Record concrete findings, root causes, file paths, open questions, and updated \`nextStep\` / \`agentNotes\` directly in \`status-tracker.js\` (and mark \`${blockedStatus}\` if a product/infra decision is needed).`);
      lines.push("3. Validate `status-tracker.js` JSON syntax and summarize your findings in plain English.");
    }

    if (extraNote) {
      lines.push("");
      lines.push(`## Additional Instructions from ${owner}`);
      lines.push(extraNote);
    }

    if (selectedTickets.length) {
      lines.push("");
      lines.push(`## Selected Tickets (${selectedTickets.length})`);
      if (mode === "swarm" || mode === "cross-harness") {
        const byRepo = new Map();
        selectedTickets.forEach((t) => {
          const r = t.repo || "root";
          if (!byRepo.has(r)) byRepo.set(r, []);
          byRepo.get(r).push(t);
        });
        for (const [repo, grp] of byRepo.entries()) {
          lines.push("");
          lines.push(`### Repo Slice: \`${repo}\` (${grp.length} ticket${grp.length === 1 ? "" : "s"})`);
          grp.forEach((t) => appendTicketBlock(lines, t));
        }
      } else {
        selectedTickets.forEach((t) => appendTicketBlock(lines, t));
      }
    }

    if (selectedPlans.length) {
      lines.push("");
      lines.push(`## Selected Plans (${selectedPlans.length})`);
      selectedPlans.forEach((p) => {
        lines.push("");
        lines.push(`### ${p.id}: ${p.title} [${p.status}, ${p.priority}]`);
        lines.push(`- **Repos:** ${(p.repos || []).join(", ")}`);
        lines.push(`- **Goal:** ${p.goal}`);
        if (p.notes) lines.push(`- **Notes:** ${p.notes}`);
        const pending = (p.milestones || []).filter((m) => m.status !== "done");
        if (pending.length) {
          lines.push("- **Remaining milestones:**");
          pending.forEach((m) => lines.push(`  - [${m.status}] ${m.title}`));
        }
        if ((p.ticketIds || []).length) lines.push(`- **Linked tickets:** ${p.ticketIds.join(", ")}`);
      });
    }

    if (selectedSuggestions.length) {
      lines.push("");
      lines.push(`## Selected Suggestions to Promote & Work (${selectedSuggestions.length})`);
      lines.push(`Promote each suggestion below into a formal \`${prefix}-NNN\` ticket in \`status-tracker.js\` before executing:`);
      selectedSuggestions.forEach((s) => {
        lines.push("");
        lines.push(`### ${s.id}: ${s.title} [Impact: ${s.impact}, Effort: ${s.effort}]`);
        lines.push(`- **Repos:** ${(s.repos || []).join(", ")}`);
        lines.push(`- **Rationale:** ${s.rationale}`);
        lines.push(`- **Proposed next step:** ${s.nextStep}`);
      });
    }

    if (includeNotes) {
      const pinned = (d.agentNotes || []).filter((n) => n.pinned);
      const invs = d.invariants || [];
      if (pinned.length || invs.length) {
        lines.push("");
        lines.push("## Guardrails & Pinned Cross-Agent Hazards (Do Not Violate)");
        pinned.forEach((n) => lines.push(`- **${n.title}** (${(n.repos || []).join(", ")}): ${n.body}`));
        invs.forEach((inv) => lines.push(`- **${inv.id} [${inv.area}]:** ${inv.rule} — ${inv.why}`));
      }
    }

    return lines.join("\n");
  }

  function nextReviewId(data) {
    const list = (data && data.reviews) || [];
    let maxNum = 0;
    for (const r of list) {
      const m = String(r.id || "").match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    return "REV-" + String(maxNum + 1).padStart(2, "0");
  }

  function buildCleanReviewPrompt(data, opts) {
    const d = data || {};
    const p = d.project || {};
    const rp = opts || {};
    const kind = rp.kind || "comprehensive";
    const exec = rp.exec || "parallel";
    const includeLive = rp.includeLive !== false;
    const writeArtifact = rp.writeArtifact !== false;
    const supersedes = rp.supersedes || "";
    const extra = String(rp.extra || "").trim();

    const root = p.workspaceRoot || ".";
    const trackerPath = root === "." ? "status-tracker.js" : root.replace(/\/$/, "") + "/status-tracker.js";
    const prefix = ticketPrefix(d);
    const nextRev = nextReviewId(d);
    const today = new Date().toISOString().slice(0, 10);
    const allRepos = ((d.overview && d.overview.repositories) || []).map((r) => r.name);
    const chosenRepos = Array.isArray(rp.repos) && rp.repos.length ? rp.repos : allRepos;

    const kindDescriptions = {
      comprehensive: "Full zero-base comprehensive security, reliability, architecture, product UX, and operations audit across all selected repositories",
      security: "Zero-base security, multi-tenant isolation, IAM/network boundary, SSRF, auth, secrets, and supply-chain audit",
      ui: "Zero-base frontend product UX, visual consistency, accessibility, state isolation, performance, and API contract audit",
      architecture: "Zero-base architecture, scaling math, concurrency, persistence, DR/failover, observability, and operational reliability audit"
    };

    const lines = [];
    lines.push(`# Clean Zero-Base Review — ${nextRev} (${today})`);
    lines.push("");
    lines.push(`Workspace root: \`${root}\``);
    lines.push(`Status tracker: \`${trackerPath}\``);
    if (p.liveProdVersion || p.currentHeadVersion) {
      lines.push(`Current versions: Prod \`${p.liveProdVersion || "—"}\` · Staging \`${p.liveStagingVersion || "—"}\` · HEAD \`${p.currentHeadVersion || "—"}\``);
    }
    lines.push(`Review type: **${kindDescriptions[kind] || kind}**`);
    lines.push(`Repositories in scope: ${chosenRepos.length ? chosenRepos.map((r) => "`" + r + "`").join(", ") : "(inspect workspace root)"}`);
    if (supersedes) {
      lines.push(`Supersedes prior review: \`${supersedes}\` (do NOT anchor to its assumptions or copy old findings verbatim)`);
    }
    lines.push("");
    lines.push("## Zero-Assumptions Audit Rules");
    lines.push("1. **Start from zero assumptions:** Do NOT read or anchor to previous review reports before inspecting the live code. Verify every finding directly against current files (`file:line`), tests, configs, and git state.");
    if (exec === "parallel") {
      lines.push("2. **Use parallel read-only specialist subagents:** Fan out across distinct repository/domain slices in parallel so each area gets a deep, unbiased code read, then synthesize and cross-check every reported finding yourself before accepting it.");
    } else {
      lines.push("2. **Systematic single-agent pass:** Audit each repository/domain methodically and verify every finding with exact `file:line` evidence.");
    }
    if (includeLive) {
      lines.push("3. **Read-only live telemetry & infra check:** Inspect live staging/production health, alarms, logs, and recent deploy state using read-only commands only (never mutate live resources during review).");
    } else {
      lines.push("3. **Code & config only:** Keep this review strictly read-only on local repositories (skip live cloud queries).");
    }
    lines.push("4. **Deduplicate only AFTER discovery:** Once your independent findings list is complete, read `status-tracker.js` (`tickets`, `suggestions`, `reviews`, `invariants`) to check which findings are genuinely new vs already tracked.");
    lines.push("5. **Tickets are the unit of action; the review is summary + reference:**");
    lines.push(`   - Create a concrete \`${prefix}-NNN\` ticket in \`status-tracker.js\` for every actionable finding (with \`priority\`, \`type\`, \`repo\`, \`context\`, \`nextStep\`, \`doneWhen\`, and exact file \`links\`), or link an existing open ticket if already tracked.`);
    lines.push("   - Put optional or governance items into `suggestions` (`SUG-NN`) or `needs-human` tickets with exact questions.");
    lines.push(`   - Prepend a new \`${nextRev}\` entry to \`reviews[]\` in \`status-tracker.js\` with \`date: "${today}"\`, \`kind: "${kind}"\`, \`status: "current"\`, \`verdict\`, concise executive \`summary\`, severity \`counts\`, \`keyThemes\`, \`reportPaths\`, \`ticketIds\`, \`suggestionIds\`, and \`supersedes\`.`);
    if (writeArtifact) {
      lines.push(`   - Save the detailed reference report under \`.ai-artifacts/${today}-${kind}-review.html\` (or \`.md\`) and reference it in \`${nextRev}.reportPaths\`.`);
    } else {
      lines.push(`   - Keep the review lightweight inside \`status-tracker.js\` (\`${nextRev}\` + linked tickets) without generating a separate HTML/MD report file.`);
    }
    lines.push("6. **Do NOT modify application source code or deploy** during this review pass — only write the report artifact (if requested) and update `status-tracker.js`.");
    lines.push("7. **Validate `status-tracker.js`** strict JSON syntax with Node before finishing, and report back in plain English.");

    if (extra) {
      lines.push("");
      lines.push("## Extra Focus & Constraints");
      lines.push(extra);
    }

    return lines.join("\n");
  }

  function mountExplorationBar(currentId) {
    if (typeof document === "undefined" || !document.body) return;
    if (document.getElementById("slate-explore-bar")) return;
    const links = [
      { id: "index", href: "./index.html", label: "All 5 Options" },
      { id: "01", href: "./01-linear-quiet.html", label: "1 · Linear Quiet" },
      { id: "02", href: "./02-studio-paper.html", label: "2 · Studio Paper" },
      { id: "03", href: "./03-kanban-flow.html", label: "3 · Kanban Flow" },
      { id: "04", href: "./04-command-deck.html", label: "4 · Command Deck" },
      { id: "05", href: "./05-vibe-studio.html", label: "5 · Vibe Studio" }
    ];
    const bar = document.createElement("div");
    bar.id = "slate-explore-bar";
    bar.style.cssText = [
      "position:relative",
      "z-index:20",
      "display:flex",
      "align-items:center",
      "justify-content:space-between",
      "gap:10px",
      "flex-wrap:wrap",
      "min-height:36px",
      "padding:5px 16px",
      "background:#0f172a",
      "color:#cbd5e1",
      "border-bottom:1px solid rgba(255,255,255,0.1)",
      "font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
      "font-size:12px"
    ].join(";");

    const navHtml = links
      .map((l) => {
        const active = l.id === currentId;
        return `<a href="${l.href}" style="text-decoration:none;padding:3px 9px;border-radius:6px;font-weight:${active ? "700" : "500"};color:${active ? "#ffffff" : "#94a3b8"};background:${active ? "rgba(99,102,241,0.32)" : "transparent"};border:1px solid ${active ? "rgba(129,140,248,0.5)" : "transparent"};white-space:nowrap;">${esc(l.label)}</a>`;
      })
      .join("");

    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;overflow-x:auto;">
        <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin-right:4px;white-space:nowrap;">UI Explorations</span>
        ${navHtml}
      </div>
      <button type="button" id="slate-explore-hide" title="Hide exploration switcher" style="border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:13px;padding:2px 6px;">✕</button>
    `;
    document.body.prepend(bar);
    const hideBtn = document.getElementById("slate-explore-hide");
    if (hideBtn) {
      hideBtn.addEventListener("click", () => bar.remove());
    }
  }

  global.SlateCore = {
    esc,
    fmtDate,
    fmtShortDate,
    isActiveStatus,
    isNeedsHuman,
    ownerLabel,
    ticketPrefix,
    getStatusMeta,
    PLAN_STATUS_META,
    PRIORITY_ORDER,
    NOTE_CAT_META,
    REVIEW_STATUS_META,
    REVIEW_KIND_META,
    getInitialData,
    parseTrackerFile,
    downloadJson,
    copyToClipboard,
    buildHarnessPrompt,
    nextReviewId,
    buildCleanReviewPrompt,
    mountExplorationBar
  };
})(typeof window !== "undefined" ? window : globalThis);
