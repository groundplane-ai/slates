#!/usr/bin/env node
/**
 * Zero-dependency Cross-Harness Compatibility Smoke-Test Suite for Agent Slates v1.
 *
 * Tests all slates (starter-slate.html + slates/*.html) across simulated installs,
 * AGENTS.md context-budget checks, idempotent upgrades, Chat App reply extraction,
 * and split-source pack/unpack round-trips for Claude Code, Codex CLI,
 * Antigravity CLI, Cursor, and ChatGPT / Claude Desktop.
 *
 * Usage:
 *   node scripts/test-harness-compat.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const VALIDATOR_PATH = path.join(__dirname, "validate-slate.mjs");
const PACKER_PATH = path.join(__dirname, "pack-slate.mjs");

function findObjectEnd(code, openBraceIdx) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escaped = false;

  for (let i = openBraceIdx; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "`") inTemplate = false;
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "`") {
      inTemplate = true;
      continue;
    }

    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new Error("Unbalanced braces while parsing script block.");
}

function maskMetadataScripts(raw) {
  return String(raw).replace(
    /<script\b[^>]*\btype=["'](?:application\/json|text\/markdown)["'][^>]*>[\s\S]*?<\/script>/gi,
    (m) => " ".repeat(m.length)
  );
}

function getMainScriptBody(rawHtml) {
  const masked = maskMetadataScripts(rawHtml);
  const scriptRe = /<script(?![^>]*\bsrc=)(?![^>]*\bdata-vendor=)(?![^>]*\btype=["'](?:application\/json|text\/markdown)["'])[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  let last = "";
  while ((match = scriptRe.exec(masked)) !== null) {
    last = match[1];
  }
  if (!last) throw new Error("No executable inline <script> found.");
  return last;
}

function extractDemoData(rawHtml, manifestText) {
  const code = getMainScriptBody(rawHtml);
  const iifeStart = code.indexOf("{");
  const demoDeclIdx = code.indexOf("const DEMO_DATA =");
  if (iifeStart === -1 || demoDeclIdx === -1) {
    throw new Error("Could not locate DEMO_DATA inside inline script.");
  }
  const openObjIdx = code.indexOf("{", demoDeclIdx);
  const endObjIdx = findObjectEnd(code, openObjIdx);
  const snippet = code.slice(iifeStart + 1, endObjIdx + 1) + ";\nreturn DEMO_DATA;";
  const ctx = {
    document: {
      getElementById(id) {
        if (id === "agent-slate-manifest") return { textContent: manifestText };
        return {};
      }
    }
  };
  const result = vm.runInNewContext(`(function () { ${snippet} })()`, ctx);
  assert.ok(result && typeof result === "object", "Evaluated DEMO_DATA is not an object.");
  return result;
}

function extractFunctionSource(code, fnName) {
  const sig = `function ${fnName}(`;
  const idx = code.indexOf(sig);
  if (idx === -1) throw new Error(`Missing ${fnName} in slate script.`);
  const openBrace = code.indexOf("{", idx);
  const closeBrace = findObjectEnd(code, openBrace);
  return code.slice(idx, closeBrace + 1);
}

function upsertFencedBlock(existing, startMarker, endMarker, blockText) {
  const re = new RegExp(
    `${escapeRegExp(startMarker)}[\\s\\S]*?${escapeRegExp(endMarker)}`,
    "m"
  );
  if (re.test(existing)) {
    return existing.replace(re, blockText.trim());
  }
  const prefix = existing.trimEnd();
  return (prefix ? prefix + "\n\n" : "") + blockText.trim() + "\n";
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function runValidate(files) {
  return execFileSync(process.execPath, [VALIDATOR_PATH, ...files], {
    encoding: "utf8"
  });
}

function collectSlatePaths() {
  const slatesDir = path.join(REPO_ROOT, "slates");
  const paths = [path.join(REPO_ROOT, "starter-slate.html")];
  const entries = fs
    .readdirSync(slatesDir)
    .filter((f) => f.endsWith(".html"))
    .sort();
  for (const f of entries) paths.push(path.join(slatesDir, f));
  return paths;
}

function writeTrackerJs(filePath, data, legacy = false) {
  const head = legacy ? "window.STATUS_TRACKER_DATA = " : `(window.__AGENT_SLATES__ ||= {})["status-tracker"] = `;
  fs.writeFileSync(filePath, `${head}${JSON.stringify(data, null, 2)};\n`, "utf8");
}

function testCodebaseQuiz(tmpRoot) {
  const rawHtml = fs.readFileSync(path.join(REPO_ROOT, "slates", "codebase-quiz.html"), "utf8");
  const manText = rawHtml.match(/<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i)[1].trim();
  const instr = rawHtml.match(/<script\s+type=["']text\/markdown["']\s+id=["']llm-install-instructions["']\s*>([\s\S]*?)<\/script>/i)[1];
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const demo = clone(extractDemoData(rawHtml, manText));
  const script = getMainScriptBody(rawHtml);
  const workDir = path.join(tmpRoot, "quiz");
  fs.mkdirSync(workDir, { recursive: true });

  // 9a. ## VALIDATE accepts DEMO_DATA (with visuals) and legacy data, rejects bad v1.1 fields.
  const valSection = instr.slice(instr.indexOf("## VALIDATE"));
  const valJs = valSection.slice(valSection.indexOf("node -e '") + "node -e '".length, valSection.indexOf("\n'\n"));
  assert.ok(valJs.includes("learnList") && valJs.includes("optionVisuals"), "## VALIDATE does not check learnList / optionVisuals");
  const runValidateCmd = (data) => {
    const dir = fs.mkdtempSync(path.join(workDir, "val-"));
    fs.writeFileSync(path.join(dir, "codebase-quiz.js"), `(window.__AGENT_SLATES__ ||= {})["codebase-quiz"] = ${JSON.stringify(data, null, 2)};\n`, "utf8");
    try {
      return { ok: true, out: execFileSync(process.execPath, ["-e", valJs], { cwd: dir, encoding: "utf8", stdio: "pipe" }) };
    } catch (err) {
      return { ok: false, out: `${err.stdout || ""}${err.stderr || ""}` };
    }
  };
  const demoVal = runValidateCmd(demo);
  assert.ok(demoVal.ok && /visuals/.test(demoVal.out), `## VALIDATE rejected DEMO_DATA:\n${demoVal.out}`);
  const legacy = clone(demo);
  delete legacy.learnList;
  legacy.questions = legacy.questions.filter((q) => !q.visual && !q.optionVisuals);
  assert.ok(runValidateCmd(legacy).ok, "## VALIDATE rejected legacy data without v1.1 fields");
  const vq = (d) => d.questions.find((q) => q.id === "Q-09");
  const badCases = [
    ["edge to unknown node", (d) => { vq(d).visual.edges[0].to = "nope"; }],
    ["group contains unknown id", (d) => { vq(d).visual.groups[0].contains.push("nope"); }],
    ["unknown shape", (d) => { vq(d).visual.nodes[0].shape = "hexagon"; }],
    ["highlight matches nothing", (d) => { vq(d).visual.highlight = ["nope"]; }],
    ["optionVisuals length", (d) => { d.questions.find((q) => q.id === "Q-10").optionVisuals.pop(); }],
    ["unknown answer shape", (d) => { d.answers["Q-02"] = { chosenIndex: 1, correct: false, unknown: true }; }],
    ["bad learnList status", (d) => { d.learnList = [{ id: "Q-02", status: "done" }]; }]
  ];
  for (const [label, mutate] of badCases) {
    const bad = clone(demo);
    mutate(bad);
    assert.ok(!runValidateCmd(bad).ok, `## VALIDATE accepted invalid data (${label})`);
  }

  // 9b. Pure visual renderer: draws SVG, escapes data, describes the diagram in text.
  const start = script.indexOf("// ---- visual-renderer:start");
  const end = script.indexOf("// ---- visual-renderer:end");
  assert.ok(start > 0 && end > start, "codebase-quiz visual-renderer block markers missing");
  const api = vm.runInNewContext(`${script.slice(script.indexOf("function esc("), end)}\n({ renderVisualHtml, vzDescribe, vzNormalize });`, {});
  const html = api.renderVisualHtml(vq(demo).visual);
  assert.ok(html.includes("<svg") && html.includes("Retry queue") && html.includes("vz-group"), "diagram did not render");
  const evil = api.renderVisualHtml({ kind: "diagram", nodes: [{ id: "a", label: "<img src=x onerror=alert(1)>" }], edges: [{ from: "a", to: "zzz" }] });
  assert.ok(!evil.includes("<img") && /unknown node/.test(evil), "visual label not escaped or invalid edge not reported");
  assert.ok(api.renderVisualHtml({ kind: "ascii", text: "A --> B <b>" }).includes("A --&gt; B &lt;b&gt;"), "ascii visual not escaped");
  const desc = api.vzDescribe(vq(demo).visual);
  assert.ok(/Groups:/.test(desc) && /Nodes:/.test(desc) && /api -> queue: "enqueue"/.test(desc), `visual description incomplete:\n${desc}`);

  // 9c. Paste-reply merges keep and update learnList; full reloads keep the browser's entries.
  const mergeFns = ["nowIso", "mergeById", "mergeLearnList", "mergeIncomingPatch"].map((n) => extractFunctionSource(script, n)).join("\n");
  const merge = (cur, inc) => clone(vm.runInNewContext(`${mergeFns}\nmergeIncomingPatch(${JSON.stringify(cur)}, ${JSON.stringify(inc)}).nextData;`, {}));
  const cur = clone(demo);
  cur.answers["Q-02"] = { chosenIndex: null, correct: false, unknown: true };
  cur.learnList = [{ id: "Q-02", addedAt: "2026-12-08T09:00:00Z", reason: "unknown", status: "active" }];
  const cleared = merge(cur, { learnList: [{ id: "Q-02", status: "learned" }], questions: [{ id: "Q-02", explanation: "Sharper." }] });
  assert.equal(cleared.learnList[0].status, "learned", "reply did not mark the item learned");
  assert.equal(cleared.learnList[0].addedAt, "2026-12-08T09:00:00Z", "reply lost addedAt");
  assert.ok(cleared.learnList[0].learnedAt, "learnedAt not stamped");
  assert.equal(cleared.answers["Q-02"].unknown, true, "reply dropped the unknown answer");
  assert.equal(cleared.questions.find((q) => q.id === "Q-02").explanation, "Sharper.", "reply did not refine the explanation");
  assert.ok(vq(cleared).visual, "reply dropped an existing visual");
  const reloaded = merge(cur, Object.assign(clone(demo), { learnList: [{ id: "Q-02", status: "dismissed" }, { id: "Q-03" }] }));
  assert.equal(reloaded.learnList.find((e) => e.id === "Q-02").status, "active", "full reload overwrote the human's learnList entry");
  assert.ok(reloaded.learnList.some((e) => e.id === "Q-03" && e.status === "active"), "full reload did not add a new learnList id");
  return `VALIDATE new/legacy/${badCases.length} invalid, visual renderer + escaping, learnList merge`;
}

function testStatusTrackerFollowups(tmpRoot) {
  const slatePath = path.join(REPO_ROOT, "slates", "status-tracker.html");
  const rawHtml = fs.readFileSync(slatePath, "utf8");
  const manText = rawHtml.match(/<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i)[1].trim();
  const instr = rawHtml.match(/<script\s+type=["']text\/markdown["']\s+id=["']llm-install-instructions["']\s*>([\s\S]*?)<\/script>/i)[1];
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const demo = clone(extractDemoData(rawHtml, manText));
  const script = getMainScriptBody(rawHtml);
  const workDir = path.join(tmpRoot, "followups");
  fs.mkdirSync(workDir, { recursive: true });

  for (const marker of ["## FOLLOW-UP RUNNER (OPTIONAL)", "<!-- agent-slate:status-tracker-followups:start -->", "<!-- agent-slate:status-tracker-followups:end -->"]) {
    assert.ok(instr.includes(marker), `status-tracker instructions missing ${marker}`);
  }
  assert.ok(Array.isArray(demo.followUpRuns) && demo.followUpRuns.length > 0, "status-tracker DEMO_DATA should include followUpRuns");
  assert.ok(demo.tickets.some((t) => t.followUp && t.followUp.autoRun === true), "status-tracker DEMO_DATA should include an autoRun followUp");

  // 8a. The ## VALIDATE command accepts new and legacy data and rejects bad follow-up fields.
  const valSection = instr.slice(instr.indexOf("## VALIDATE"));
  const valJs = valSection.slice(valSection.indexOf("node -e '") + "node -e '".length, valSection.indexOf("\n'\n"));
  assert.ok(valJs.includes("followUpRuns"), "## VALIDATE does not check followUpRuns");
  const runValidateCmd = (data, legacy) => {
    const dir = fs.mkdtempSync(path.join(workDir, "val-"));
    writeTrackerJs(path.join(dir, "status-tracker.js"), data, legacy);
    try {
      return { ok: true, out: execFileSync(process.execPath, ["-e", valJs], { cwd: dir, encoding: "utf8", stdio: "pipe" }) };
    } catch (err) {
      return { ok: false, out: `${err.stdout || ""}${err.stderr || ""}` };
    }
  };
  const demoVal = runValidateCmd(demo, false);
  assert.ok(demoVal.ok && /follow-up runs/.test(demoVal.out), `## VALIDATE rejected DEMO_DATA:\n${demoVal.out}`);
  const legacy = clone(demo);
  delete legacy.followUpConfig;
  delete legacy.followUpRuns;
  legacy.tickets.forEach((t) => delete t.followUp);
  assert.ok(runValidateCmd(legacy, true).ok, "## VALIDATE rejected legacy data without follow-up fields");
  const badCases = [
    ["autoRun not boolean", (d) => { d.tickets.find((t) => t.followUp).followUp.autoRun = "yes"; }],
    ["autoRun without allowed", (d) => { delete d.tickets.find((t) => t.followUp && t.followUp.autoRun).followUp.allowed; }],
    ["bad lastResult", (d) => { d.tickets.find((t) => t.followUp).followUp.lastResult = "ok"; }],
    ["unknown run ticket", (d) => { d.followUpRuns[0].processed[0].ticketId = "NOPE-1"; }],
    ["duplicate run id", (d) => { d.followUpRuns.push(clone(d.followUpRuns[0])); }],
    ["bad scheduler", (d) => { d.followUpConfig.scheduler = "anacron"; }]
  ];
  for (const [label, mutate] of badCases) {
    const bad = clone(demo);
    mutate(bad);
    assert.ok(!runValidateCmd(bad, false).ok, `## VALIDATE accepted invalid data (${label})`);
  }

  // 8b. Paste-reply merges and full replacements preserve follow-up data.
  const mergeFns = ["mergeById", "mergeIncomingPatch"].map((n) => extractFunctionSource(script, n)).join("\n");
  const merge = (cur, inc) => clone(vm.runInNewContext(`${mergeFns}\nmergeIncomingPatch(${JSON.stringify(cur)}, ${JSON.stringify(inc)}).nextData;`, {}));
  const fuTicket = demo.tickets.find((t) => t.followUp && t.followUp.autoRun);
  const partial = merge(demo, { tickets: [{ id: fuTicket.id, followUp: { lastResult: "pass", attempts: 2 } }] });
  const mergedFu = partial.tickets.find((t) => t.id === fuTicket.id).followUp;
  assert.equal(mergedFu.lastResult, "pass", "partial ticket patch did not update followUp.lastResult");
  assert.equal(mergedFu.check, fuTicket.followUp.check, "partial ticket patch dropped followUp.check");
  assert.equal(mergedFu.allowed, fuTicket.followUp.allowed, "partial ticket patch dropped followUp.allowed");
  const runId = demo.followUpRuns[0].id;
  const runPatch = merge(demo, { followUpRuns: [{ id: runId, acknowledged: true }, { id: "RUN-NEW", acknowledged: false, processed: [] }] });
  assert.equal(runPatch.followUpRuns.length, demo.followUpRuns.length + 1, "followUpRuns patch did not append the new run");
  assert.equal(runPatch.followUpRuns.find((r) => r.id === runId).acknowledged, true, "followUpRuns patch did not update acknowledged");
  assert.ok(runPatch.followUpRuns.find((r) => r.id === runId).summary, "followUpRuns patch dropped the run summary");
  const configPatch = merge(demo, { followUpConfig: { enabled: false } });
  assert.equal(configPatch.followUpConfig.enabled, false, "followUpConfig patch did not apply");
  assert.equal(configPatch.followUpConfig.command, demo.followUpConfig.command, "followUpConfig patch dropped command");
  const full = clone(legacy);
  full.schemaVersion = "1.0";
  const replaced = merge(demo, full);
  assert.deepEqual(replaced.followUpConfig, demo.followUpConfig, "full replacement dropped followUpConfig");
  assert.deepEqual(replaced.followUpRuns, demo.followUpRuns, "full replacement dropped followUpRuns");

  // 8c. Generated files (filled from the instruction templates) for every scheduler.
  const genFns = ["fuHarnessPresets", "fuTemplate", "fuShellQuote", "fuXml", "fuSystemdPath", "fuSlug", "fuParseTimes", "fuBuildFiles"]
    .map((n) => extractFunctionSource(script, n)).join("\n");
  const build = (cfg) => vm.runInNewContext(`${genFns}\nfuBuildFiles(${JSON.stringify(instr)}, ${JSON.stringify(cfg)});`, {});
  const times = clone(vm.runInNewContext(`${genFns}\nfuParseTimes("17:00, 9:00, 25:00, nope, 09:00");`, {}));
  assert.deepEqual(times.times.map((t) => t.key), ["09:00", "17:00"], "fuParseTimes did not sort / dedupe times");
  assert.deepEqual([...times.invalid], ["25:00", "nope"], "fuParseTimes did not report invalid times");
  const baseCfg = {
    harness: "claude-code", command: 'claude -p "$FOLLOWUP_PROMPT" --permission-mode auto', times: times.times, days: "daily",
    maxTickets: 3, budget: "5", maxMinutes: 30, notify: "tracker", repoDir: "/repo", trackerDir: "/repo/.slates", pathPrefix: "", project: "My Project"
  };
  const noPlaceholders = (text, label) => assert.ok(!/@@[A-Z_]+@@/.test(text), `unfilled @@placeholder@@ in ${label}:\n${text}`);
  const sys = build({ ...baseCfg, scheduler: "systemd" });
  assert.equal(sys.sched.units.length, 2, "systemd should produce a service and a timer");
  const timer = sys.sched.units[1].content;
  assert.ok(timer.includes("Persistent=true") && timer.includes("OnCalendar=*-*-* 09:00:00") && timer.includes("OnCalendar=*-*-* 17:00:00"), `systemd timer wrong:\n${timer}`);
  assert.ok(sys.sched.units[0].content.includes("ExecStart=/bin/sh /repo/.slates/.followups/run-followups.sh"), "systemd service ExecStart wrong");
  noPlaceholders(sys.files[0].content, "runner");
  noPlaceholders(timer + sys.sched.units[0].content, "systemd units");
  assert.equal(sys.config.scheduler, "systemd");
  assert.equal(sys.config.maxBudgetPerRun, 5);
  const canonicalPrompt = instr.split("<!-- template:followup-prompt:start -->")[1].split("<!-- template:followup-prompt:end -->")[0]
    .trim().replace(/^```text\n/, "").replace(/\n```$/, "");
  assert.equal(sys.files[1].content.trim(), canonicalPrompt.trim(), "prompt file differs from the canonical prompt");
  const plist = build({ ...baseCfg, scheduler: "launchd", days: "weekdays" }).sched.units[0].content;
  assert.equal((plist.match(/<key>Weekday<\/key>/g) || []).length, 10, "launchd weekdays should have 5 dicts per time");
  noPlaceholders(plist, "launchd plist");
  const cron = build({ ...baseCfg, scheduler: "cron", days: "weekdays" }).sched.units[0].content;
  assert.ok(cron.includes("0 9 * * 1-5 /bin/sh '/repo/.slates/.followups/run-followups.sh' # status-tracker-followups:my-project"), `cron lines wrong:\n${cron}`);
  const ps = build({ ...baseCfg, scheduler: "task-scheduler" }).sched.units[0].content;
  assert.ok(ps.includes("-StartWhenAvailable") && ps.includes('-At "17:00"'), `Task Scheduler script wrong:\n${ps}`);
  noPlaceholders(ps, "Task Scheduler script");
  assert.equal(build({ ...baseCfg, scheduler: "none" }).sched.units.length, 0, "scheduler none should not create entries");

  if (process.platform === "win32") {
    return "VALIDATE new/legacy/invalid, merge preservation, scheduler files (runner shell run skipped on Windows)";
  }

  // 8d. End-to-end runner with a fake agent command, in a path with a space and an apostrophe.
  const repoDir = path.join(workDir, "repo dir");
  const trackerDir = path.join(repoDir, "it's .slates");
  fs.mkdirSync(path.join(trackerDir, ".followups"), { recursive: true });
  const fakeCmd = `printf '%s\\n' "$FOLLOWUP_RUN_ID" >> "$REPO_DIR/agent-ran.txt"; printf '%s' "$FOLLOWUP_PROMPT" > "$REPO_DIR/agent-prompt.txt"; sleep "\${FAKE_AGENT_SLEEP:-0}"`;
  const e2e = build({ ...baseCfg, command: fakeCmd, budget: "", repoDir, trackerDir, scheduler: "none" });
  const runnerPath = path.join(trackerDir, ".followups", "run-followups.sh");
  fs.writeFileSync(runnerPath, e2e.files[0].content, { mode: 0o755 });
  fs.writeFileSync(path.join(trackerDir, ".followups", "followup-prompt.md"), e2e.files[1].content);
  execFileSync("sh", ["-n", runnerPath]);

  const trackerFile = path.join(trackerDir, "status-tracker.js");
  const ranFile = path.join(repoDir, "agent-ran.txt");
  const runnerLog = path.join(trackerDir, ".followups", "logs", "runner.log");
  const runRunner = () => execFileSync("sh", [runnerPath], { encoding: "utf8" });
  const ranCount = () => (fs.existsSync(ranFile) ? fs.readFileSync(ranFile, "utf8").split("\n").filter(Boolean).length : 0);

  const dueData = clone(demo);
  dueData.followUpConfig.enabled = true;
  writeTrackerJs(trackerFile, dueData);
  runRunner();
  assert.equal(ranCount(), 1, "runner did not start the agent for a due follow-up");
  assert.match(fs.readFileSync(ranFile, "utf8"), /^RUN-\d{8}T\d{6}Z/, "runner did not export FOLLOWUP_RUN_ID");
  const promptSent = fs.readFileSync(path.join(repoDir, "agent-prompt.txt"), "utf8");
  assert.ok(promptSent.startsWith(canonicalPrompt.trim()), "runner prompt does not start with the canonical prompt");
  assert.ok(promptSent.includes("Run id: RUN-") && promptSent.includes(`Tracker file: ${trackerFile}`), "runner prompt is missing the run header");

  const paused = clone(dueData);
  paused.followUpConfig.enabled = false;
  writeTrackerJs(trackerFile, paused);
  runRunner();
  assert.equal(ranCount(), 1, "runner started the agent while followUpConfig.enabled is false");
  assert.match(fs.readFileSync(runnerLog, "utf8"), /skip: followUpConfig\.enabled is false/);

  const notDue = clone(dueData);
  notDue.tickets.forEach((t) => { if (t.followUp) t.followUp.dueAt = "2999-01-01T00:00:00Z"; });
  writeTrackerJs(trackerFile, notDue);
  runRunner();
  assert.equal(ranCount(), 1, "runner started the agent with nothing due");
  assert.match(fs.readFileSync(runnerLog, "utf8"), /skip: no follow-ups due/);

  // Two overlapping runs: the second must back off while the first holds the lock.
  writeTrackerJs(trackerFile, dueData);
  execFileSync("sh", ["-c", 'FAKE_AGENT_SLEEP=3 sh "$1" & sleep 1; sh "$1"; wait', "sh", runnerPath]);
  assert.equal(ranCount(), 2, "overlapping runners started more than one agent run");
  assert.match(fs.readFileSync(runnerLog, "utf8"), /skip: (another run holds|run \d+ is still active)/, "second runner did not report the held lock");
  return "VALIDATE new/legacy/invalid, merge preservation, scheduler files, runner run/pause/nothing-due/lock";
}

function main() {
  const slatePaths = collectSlatePaths();
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "agent-slates-compat-"));
  const repoDir = path.join(tmpRoot, "sample-repo");
  const slatesOutDir = path.join(repoDir, ".slates");
  fs.mkdirSync(slatesOutDir, { recursive: true });
  fs.mkdirSync(path.join(repoDir, ".cursor", "rules"), { recursive: true });

  fs.writeFileSync(
    path.join(repoDir, "package.json"),
    JSON.stringify({ name: "compat-smoke-fixture", private: true }, null, 2) + "\n",
    "utf8"
  );
  fs.writeFileSync(path.join(repoDir, "AGENTS.md"), "# AGENTS.md\n\nRepo conventions apply.\n", "utf8");
  fs.writeFileSync(path.join(repoDir, "CLAUDE.md"), "# CLAUDE.md\n\nFollow ./AGENTS.md for workspace rules.\n", "utf8");
  fs.writeFileSync(path.join(repoDir, "GEMINI.md"), "# GEMINI.md\n\nFollow ./AGENTS.md for workspace rules.\n", "utf8");
  fs.writeFileSync(
    path.join(repoDir, ".cursor", "rules", "agent-slates.mdc"),
    "---\ndescription: Agent Slates instructions\nalwaysApply: true\n---\nFollow ./AGENTS.md for installed Agent Slates.\n",
    "utf8"
  );

  const reportRows = [];

  try {
    // Suite 1: Manifest & Instruction Completeness + Strict Validator (0 warnings)
    const valOut = runValidate(slatePaths);
    assert.ok(!valOut.includes("WARN:"), `Unexpected warnings in validator output:\n${valOut}`);

    // Suite 2, 3, 4 across every slate
    for (const slatePath of slatePaths) {
      const relPath = path.relative(REPO_ROOT, slatePath);
      const rawHtml = fs.readFileSync(slatePath, "utf8");
      const manMatch = rawHtml.match(
        /<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i
      );
      const instrMatch = rawHtml.match(
        /<script\s+type=["']text\/markdown["']\s+id=["']llm-install-instructions["']\s*>([\s\S]*?)<\/script>/i
      );
      assert.ok(manMatch && instrMatch, `${relPath} missing manifest or instructions.`);
      const manifest = JSON.parse(manMatch[1].trim());
      const instr = instrMatch[1];

      for (const heading of [
        "## INSTALL",
        "## UPGRADE",
        "## CHAT APP MODE",
        "## SCHEMA",
        "## AGENTS.MD BLOCK",
        "## VALIDATE",
        "## UNINSTALL"
      ]) {
        assert.ok(instr.includes(heading), `${relPath} missing ${heading}`);
      }
      assert.match(instr, /preserve/i, `${relPath} ## UPGRADE should instruct preserving user data`);

      // Suite 2: Simulated Install (<id>.js + AGENTS.md idempotency)
      const demoObj = extractDemoData(rawHtml, manMatch[1].trim());
      const jsPath = path.join(slatesOutDir, `${manifest.id}.js`);
      const htmlDest = path.join(slatesOutDir, `${manifest.id}.html`);
      fs.copyFileSync(slatePath, htmlDest);
      const serialized = `(window.__AGENT_SLATES__ ||= {})[${JSON.stringify(manifest.id)}] = ${JSON.stringify(demoObj, null, 2)};\n`;
      fs.writeFileSync(jsPath, serialized, "utf8");
      const jsVal = runValidate([jsPath]);
      assert.ok(jsVal.includes("PASS") && !jsVal.includes("WARN:"), `${manifest.id}.js failed validation:\n${jsVal}`);

      const startMarker = `<!-- ${manifest.agentsBlockId}:start -->`;
      const endMarker = `<!-- ${manifest.agentsBlockId}:end -->`;
      const blockScope = instr.slice(instr.indexOf("## AGENTS.MD BLOCK"));
      const sIdx = blockScope.indexOf(startMarker);
      const eIdx = blockScope.indexOf(endMarker, sIdx) + endMarker.length;
      const fencedBlock = blockScope.slice(sIdx, eIdx);

      const agentsPath = path.join(repoDir, "AGENTS.md");
      const firstPatch = upsertFencedBlock(
        fs.readFileSync(agentsPath, "utf8"),
        startMarker,
        endMarker,
        fencedBlock
      );
      fs.writeFileSync(agentsPath, firstPatch, "utf8");

      const secondPatch = upsertFencedBlock(
        fs.readFileSync(agentsPath, "utf8"),
        startMarker,
        endMarker,
        fencedBlock
      );
      assert.equal(secondPatch, firstPatch, `${manifest.id} AGENTS.md patch was not idempotent.`);
      assert.equal(
        secondPatch.split(startMarker).length - 1,
        1,
        `${manifest.id} duplicated AGENTS.md block.`
      );

      // Suite 3: Non-Destructive Upgrade Simulation
      const upgradedObj = JSON.parse(JSON.stringify(demoObj));
      upgradedObj.project = upgradedObj.project || {};
      upgradedObj.project.ownerName = "UpgradePreservedOwner";
      upgradedObj.project.ui = upgradedObj.project.ui || {};
      upgradedObj.project.ui.accentColor = "#0ea5e9";
      fs.writeFileSync(
        jsPath,
        `(window.__AGENT_SLATES__ ||= {})[${JSON.stringify(manifest.id)}] = ${JSON.stringify(upgradedObj, null, 2)};\n`,
        "utf8"
      );
      fs.copyFileSync(slatePath, htmlDest); // Simulate replacing <id>.html
      const reloadedRaw = fs.readFileSync(jsPath, "utf8");
      assert.ok(reloadedRaw.includes("UpgradePreservedOwner"), `${manifest.id}.js lost ownerName on upgrade.`);
      assert.ok(reloadedRaw.includes("#0ea5e9"), `${manifest.id}.js lost UI theme accent on upgrade.`);
      runValidate([jsPath]);

      // Suite 4: Chat App Reply Extractor Smoke Test
      const scriptBody = getMainScriptBody(rawHtml);
      const stripSrc = extractFunctionSource(scriptBody, "stripEnvelope");
      const extractSrc = extractFunctionSource(scriptBody, "extractJsonFromReply");
      const sampleReply = `Here is the summary update:\n\n\`\`\`json\n{\n  "project": { "ownerName": "ChatAppTester" }\n}\n\`\`\`\n\nPaste this back into your slate.`;
      const extracted = vm.runInNewContext(
        `${stripSrc}\n${extractSrc}\nextractJsonFromReply(${JSON.stringify(sampleReply)});`,
        {}
      );
      assert.equal(
        extracted?.project?.ownerName,
        "ChatAppTester",
        `${manifest.id} extractJsonFromReply failed on fenced JSON reply.`
      );

      reportRows.push({
        id: manifest.id,
        version: manifest.version,
        activation: manifest.activation,
        install: "PASS",
        upgrade: "PASS",
        chatExtract: "PASS"
      });
    }

    // Verify cross-harness discovery files point to AGENTS.md
    for (const relHarness of ["CLAUDE.md", "GEMINI.md", ".cursor/rules/agent-slates.mdc"]) {
      const content = fs.readFileSync(path.join(repoDir, relHarness), "utf8");
      assert.ok(content.includes("AGENTS.md"), `${relHarness} does not point to AGENTS.md`);
    }
    const agentsText = fs.readFileSync(path.join(repoDir, "AGENTS.md"), "utf8");
    const totalAgentsLines = agentsText.split("\n").length;

    // Suite 5: Multi-File Packer Round-Trip Smoke Test (Zero-Dep Slate)
    const unpackDir = path.join(tmpRoot, "src", "decision-matrix");
    const repackedHtml = path.join(tmpRoot, "packed", "decision-matrix.html");
    execFileSync(
      process.execPath,
      [PACKER_PATH, "--unpack", path.join(REPO_ROOT, "slates", "decision-matrix.html"), "--out", unpackDir],
      { encoding: "utf8" }
    );
    const packOut = execFileSync(
      process.execPath,
      [PACKER_PATH, unpackDir, "--out", repackedHtml],
      { encoding: "utf8" }
    );
    assert.ok(packOut.includes("PASS") && !packOut.includes("WARN:"), `Repacked slate failed validation:\n${packOut}`);

    // Suite 6: Vendored Library Integrity, Round-Trip, Direct-LLM-Edit & Tamper Tests
    const vendoredSlates = [];
    for (const slatePath of slatePaths) {
      const raw = fs.readFileSync(slatePath, "utf8");
      const mMatch = raw.match(/<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i);
      const man = JSON.parse(mMatch[1].trim());
      if (Array.isArray(man.vendor) && man.vendor.length > 0) {
        vendoredSlates.push({ slatePath, man });
      }
    }
    assert.ok(vendoredSlates.length >= 5, `Expected at least 5 vendored slates, found ${vendoredSlates.length}`);

    for (const { slatePath, man } of vendoredSlates) {
      // 6a. Unpack -> Pack round-trip
      const vUnpackDir = path.join(tmpRoot, "vendor-unpack", man.id);
      const vRepackedHtml = path.join(tmpRoot, "vendor-repacked", `${man.id}.html`);
      execFileSync(
        process.execPath,
        [PACKER_PATH, "--unpack", slatePath, "--out", vUnpackDir],
        { encoding: "utf8" }
      );
      for (const vEntry of man.vendor) {
        const vFilePath = path.join(vUnpackDir, "vendor", vEntry.file || `${vEntry.name}.js`);
        assert.ok(fs.existsSync(vFilePath), `${man.id}: --unpack did not extract vendor/${vEntry.file}`);
      }
      const appJsUnpacked = fs.readFileSync(path.join(vUnpackDir, "app.js"), "utf8");
      assert.ok(!appJsUnpacked.includes("data-vendor"), `${man.id}: unpacked app.js should not contain vendor scripts`);

      const vPackOut = execFileSync(
        process.execPath,
        [PACKER_PATH, vUnpackDir, "--out", vRepackedHtml],
        { encoding: "utf8" }
      );
      assert.ok(vPackOut.includes("PASS") && !vPackOut.includes("WARN:"), `${man.id}: repacked vendored slate failed validation:\n${vPackOut}`);

      // 6b. Direct-Edit-by-LLM compatibility (NO src/, NO pack-slate.mjs)
      const directHtmlPath = path.join(tmpRoot, "direct-edit", `${man.id}.html`);
      fs.mkdirSync(path.dirname(directHtmlPath), { recursive: true });
      let directRaw = fs.readFileSync(slatePath, "utf8");
      assert.ok(directRaw.includes("<!-- agent-slate:styles:start -->"), `${man.id} missing styles zone fence`);
      assert.ok(directRaw.includes("<!-- agent-slate:body:end -->"), `${man.id} missing body zone fence`);
      assert.ok(directRaw.includes("<!-- agent-slate:vendor:start -->"), `${man.id} missing vendor zone fence`);
      assert.ok(directRaw.includes("<!-- agent-slate:app:start -->"), `${man.id} missing app zone fence`);

      const headEndPos = directRaw.toLowerCase().indexOf("</head>");
      const headPart = directRaw.slice(0, headEndPos);
      const bodyPart = directRaw.slice(headEndPos);
      directRaw =
        headPart.replace("</style>", "  /* llm-direct-edit-css */\n  </style>") +
        bodyPart
          .replace("<!-- agent-slate:body:end -->", "<!-- llm-direct-edit-body -->\n<!-- agent-slate:body:end -->")
          .replace(/<!-- agent-slate:app:start -->\s*<script>/, "<!-- agent-slate:app:start -->\n  <script>\n    /* llm-direct-edit-js */");
      fs.writeFileSync(directHtmlPath, directRaw, "utf8");

      const directVal = runValidate([directHtmlPath]);
      assert.ok(directVal.includes("PASS") && !directVal.includes("WARN:"), `${man.id}: direct LLM edit broke validation:\n${directVal}`);

      // Verify DEMO_DATA & Chat App reply extractor still work after direct edit
      const directManText = directRaw.match(/<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i)[1].trim();
      extractDemoData(directRaw, directManText);
      const editedScript = getMainScriptBody(directRaw);
      assert.ok(editedScript.includes("llm-direct-edit-js"), `${man.id}: getMainScriptBody failed to see direct JS edit`);

      // Verify recipient can still --unpack a directly edited slate without losing edits or vendor bundle
      const directUnpackDir = path.join(tmpRoot, "direct-unpack", man.id);
      execFileSync(
        process.execPath,
        [PACKER_PATH, "--unpack", directHtmlPath, "--out", directUnpackDir],
        { encoding: "utf8" }
      );
      assert.ok(fs.readFileSync(path.join(directUnpackDir, "styles.css"), "utf8").includes("llm-direct-edit-css"));
      assert.ok(fs.readFileSync(path.join(directUnpackDir, "body.html"), "utf8").includes("llm-direct-edit-body"));
      assert.ok(fs.readFileSync(path.join(directUnpackDir, "app.js"), "utf8").includes("llm-direct-edit-js"));
      for (const vEntry of man.vendor) {
        const vFilePath = path.join(directUnpackDir, "vendor", vEntry.file || `${vEntry.name}.js`);
        assert.ok(fs.existsSync(vFilePath), `${man.id}: missing vendor/${vEntry.file} after unpacking directly edited slate`);
      }
    }

    // 6c. Tamper detection check on first vendored slate
    const firstVendor = vendoredSlates[0];
    const tamperedPath = path.join(tmpRoot, "tampered.html");
    const origRaw = fs.readFileSync(firstVendor.slatePath, "utf8");
    const tamperedRaw = origRaw.replace(
      /(<script\b[^>]*\bdata-vendor=[^>]*>\s*\n?)([\s\S])/,
      (_, head, ch) => `${head}${ch === "/" ? "*" : "/"}${ch}`
    );
    assert.notEqual(tamperedRaw, origRaw, "Failed to inject tamper mutation for test");
    fs.writeFileSync(tamperedPath, tamperedRaw, "utf8");
    let tamperCaught = false;
    try {
      execFileSync(process.execPath, [VALIDATOR_PATH, tamperedPath], { encoding: "utf8", stdio: "pipe" });
    } catch (err) {
      const combined = `${err.stdout || ""}\n${err.stderr || ""}`;
      if (/sha256|mismatch/i.test(combined)) tamperCaught = true;
    }
    assert.ok(tamperCaught, "validate-slate.mjs failed to reject tampered vendor script SHA-256");

    // 7. Scaffolding (--init v1.0.0 reset), --add-vendor-file CLI, & Wait-Time Slate Seeder
    const repoRoot = path.dirname(path.dirname(PACKER_PATH));
    const seederPath = path.join(repoRoot, "skills", "wait-time-slates", "scripts", "seed-wait-slate.mjs");

    // 7a. --init resets instructions.md header to v1.0.0 regardless of starter-slate.html version
    const initDir = path.join(tmpRoot, "init-slate");
    execFileSync(
      process.execPath,
      [PACKER_PATH, "--init", initDir, "--id", "custom-ops", "--name", "Custom Ops Slate"],
      { encoding: "utf8" }
    );
    const initInstr = fs.readFileSync(path.join(initDir, "instructions.md"), "utf8");
    assert.ok(/SLATE:\s*custom-ops\s*\(v1\.0\.0\)/.test(initInstr), "pack-slate --init did not reset instructions header to v1.0.0");

    // 7b. --add-vendor-file + pack + validate-slate (SHA-256 & zone fences)
    const dummyLibPath = path.join(tmpRoot, "mini-widget.min.js");
    fs.writeFileSync(dummyLibPath, '(function(g){g.MiniWidget={v:"1.2.3"};})(typeof globalThis!=="undefined"?globalThis:window);\n', "utf8");
    execFileSync(
      process.execPath,
      [
        PACKER_PATH,
        "--add-vendor-file", initDir,
        "--file", dummyLibPath,
        "--name", "mini-widget",
        "--version", "1.2.3",
        "--license", "MIT",
        "--global", "MiniWidget"
      ],
      { encoding: "utf8" }
    );
    const packedCustomHtml = path.join(tmpRoot, "custom-ops.html");
    const pack7bOut = execFileSync(
      process.execPath,
      [PACKER_PATH, initDir, "--out", packedCustomHtml],
      { encoding: "utf8" }
    );
    assert.ok(pack7bOut.includes("PASS") && !pack7bOut.includes("WARN:"), `Suite 7b pack warning/error:\n${pack7bOut}`);
    const val7bOut = execFileSync(process.execPath, [VALIDATOR_PATH, packedCustomHtml], { encoding: "utf8" });
    assert.ok(val7bOut.includes("PASS") && !val7bOut.includes("WARN:"), `Suite 7b validate warning/error:\n${val7bOut}`);
    const packedCustomRaw = fs.readFileSync(packedCustomHtml, "utf8");
    const packedCustomManMatch = packedCustomRaw.match(/<script\s+type="application\/json"\s+id="agent-slate-manifest">([\s\S]*?)<\/script>/);
    assert.ok(packedCustomManMatch, "packed custom-ops.html missing manifest");
    const packedCustomMan = JSON.parse(packedCustomManMatch[1]);
    assert.ok(Array.isArray(packedCustomMan.vendor) && packedCustomMan.vendor.length === 1, "custom-ops.html missing vendor manifest entry");
    assert.match(packedCustomMan.vendor[0].sha256 || "", /^[a-f0-9]{64}$/, "custom-ops.html vendor sha256 invalid");

    // 7c. Wait-Time Slate Seeder CLI (codebase-quiz + wait-puzzle)
    const waitOutDir = path.join(tmpRoot, "wait-slates");
    const quizPayloadPath = path.join(tmpRoot, "quiz-payload.json");
    fs.writeFileSync(quizPayloadPath, JSON.stringify({
      project: { name: "Test Repo", updatedBy: "compat-suite" },
      agentRun: { taskTitle: "Running Suite 7", branch: "test/suite7", status: "running", filesInScope: ["scripts/pack-slate.mjs"] },
      questions: [
        {
          id: "Q-TEST-1",
          topic: "Packer",
          format: "multiple-choice",
          difficulty: "easy",
          prompt: "Where do vendor bundles live before packing?",
          options: ["Inside app.js", "Under src/<id>/vendor/", "In package-lock.json"],
          correctIndex: 1,
          explanation: "Vendor libraries sit under src/<id>/vendor/ and get stamped with SHA-256 on pack.",
          sourceRef: "scripts/pack-slate.mjs:1"
        }
      ]
    }, null, 2), "utf8");
    execFileSync(
      process.execPath,
      [seederPath, "--slate", "codebase-quiz", "--dir", waitOutDir, "--payload", quizPayloadPath, "--copy-html"],
      { encoding: "utf8" }
    );
    execFileSync(process.execPath, [VALIDATOR_PATH, path.join(waitOutDir, "codebase-quiz.html")], { encoding: "utf8" });

    const puzzlePayloadPath = path.join(tmpRoot, "puzzle-payload.json");
    fs.writeFileSync(puzzlePayloadPath, JSON.stringify({
      project: { name: "Wait Break", updatedBy: "compat-suite" },
      agentTask: { title: "Compiling suite", status: "running", etaMinutes: 4 },
      connections: [
        {
          id: "CONN-TEST-1",
          title: "CI & Coffee",
          groups: [
            { tier: 1, category: "Node Tools", items: ["NVM", "NPM", "PNPM", "YARN"] },
            { tier: 2, category: "Coffee Drinks", items: ["LATTE", "MOCHA", "CORTADO", "ESPRESSO"] },
            { tier: 3, category: "Git Verbs", items: ["CLONE", "FETCH", "MERGE", "REBASE"] },
            { tier: 4, category: "Statuses", items: ["PASS", "WARN", "FAIL", "SKIP"] }
          ]
        }
      ],
      words: [{ id: "WORD-TEST-1", answer: "SLATE", theme: "App", clue: "Single-file HTML viewer" }]
    }, null, 2), "utf8");
    execFileSync(
      process.execPath,
      [seederPath, "--slate", "wait-puzzle", "--dir", waitOutDir, "--payload", puzzlePayloadPath, "--copy-html"],
      { encoding: "utf8" }
    );
    execFileSync(process.execPath, [VALIDATOR_PATH, path.join(waitOutDir, "wait-puzzle.html")], { encoding: "utf8" });

    // 8. Status Tracker follow-up runner: schema validation, upgrade preservation & generated runner
    const followupSummary = testStatusTrackerFollowups(tmpRoot);

    // 9. Codebase Quiz v1.1: "I don't know" / learnList data, visual questions and renderer
    const quizSummary = testCodebaseQuiz(tmpRoot);

    console.log("HARNESS COMPATIBILITY SMOKE TEST RESULTS");
    console.log("-----------------------------------------------------------------------");
    for (const row of reportRows) {
      console.log(
        `${row.id.padEnd(18)} v${row.version.padEnd(6)} ${row.activation.padEnd(10)} install=${row.install} upgrade=${row.upgrade} chatExtract=${row.chatExtract}`
      );
    }
    console.log("-----------------------------------------------------------------------");
    console.log(`Slates tested:         ${reportRows.length}`);
    console.log(`Harnesses simulated:   Claude Code (CLAUDE.md), Codex CLI (AGENTS.md), Antigravity CLI (GEMINI.md), Cursor (.cursor/rules), ChatGPT / Claude Desktop`);
    console.log(`AGENTS.md total lines: ${totalAgentsLines} lines across all ${reportRows.length} slates (idempotent double-patch verified)`);
    console.log(`Packer round-trip:     PASS (decision-matrix.html zero-dep unpack -> pack -> validate-slate.mjs)`);
    console.log(`Vendored slates:       PASS (${vendoredSlates.length} vendored slates: SHA-256, unpack/pack, direct-LLM-edit, tamper-reject)`);
    console.log(`CLI & wait seeder:     PASS (--init v1.0.0 reset, --add-vendor-file SHA-256 pack, codebase-quiz & wait-puzzle seeding)`);
    console.log(`Follow-up runner:      PASS (status-tracker: ${followupSummary})`);
    console.log(`Codebase quiz v1.1:    PASS (${quizSummary})`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main();
