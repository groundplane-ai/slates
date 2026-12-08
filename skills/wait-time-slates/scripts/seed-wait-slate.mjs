#!/usr/bin/env node
/**
 * seed-wait-slate.mjs
 *
 * Zero-dependency helper for agents to seed `codebase-quiz.js` or `wait-puzzle.js`
 * before starting long-running tasks (>2 min). Optionally copies the matching
 * single-file HTML slate into `--dir` with `--copy-html`.
 *
 * Usage:
 *   node skills/wait-time-slates/scripts/seed-wait-slate.mjs \
 *     --slate codebase-quiz|wait-puzzle \
 *     --dir <outDir> \
 *     --payload <jsonFile|-> \
 *     [--copy-html]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../../..");

const SUPPORTED = new Set(["codebase-quiz", "wait-puzzle"]);

function usage() {
  console.log(`Usage:
  node skills/wait-time-slates/scripts/seed-wait-slate.mjs --slate codebase-quiz|wait-puzzle --dir <outDir> --payload <jsonFile|-> [--copy-html]

Options:
  --slate <id>         Required: "codebase-quiz" or "wait-puzzle"
  --dir <path>         Target directory for <slate>.js (default: ".")
  --payload <file|->   JSON payload file path, or "-" to read from stdin
  --copy-html          Also copy slates/<slate>.html into --dir if needed
  -h, --help           Show this help message`);
}

function parseArgs(argv) {
  const args = { slate: "", dir: ".", payload: "", copyHtml: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") args.help = true;
    else if (a === "--copy-html") args.copyHtml = true;
    else if (a === "--slate") args.slate = argv[++i] || "";
    else if (a === "--dir") args.dir = argv[++i] || ".";
    else if (a === "--payload") args.payload = argv[++i] || "";
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function normalizeQuizPayload(raw) {
  assert(raw && typeof raw === "object" && !Array.isArray(raw), "Payload must be a JSON object.");
  assert(Array.isArray(raw.questions) && raw.questions.length > 0, "codebase-quiz payload must include a non-empty questions[] array.");

  raw.questions.forEach((q, idx) => {
    const label = `questions[${idx}] (${q && q.id ? q.id : "missing id"})`;
    assert(q && typeof q === "object", `${label} must be an object.`);
    assert(typeof q.id === "string" && q.id.trim(), `${label} missing string id.`);
    assert(typeof q.prompt === "string" && q.prompt.trim(), `${label} missing string prompt.`);
    assert(Array.isArray(q.options) && q.options.length >= 2, `${label} must have options[] with at least 2 entries.`);
    assert(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length, `${label} has invalid correctIndex (${q.correctIndex}).`);
    assert(typeof q.explanation === "string" && q.explanation.trim(), `${label} missing explanation.`);
  });

  const now = new Date().toISOString();
  const project = Object.assign(
    {
      name: "Repository Revision Quiz",
      subtitle: "Stay in sync while your agent works",
      ownerName: "Engineer",
      updatedAt: now,
      updatedBy: "coding-agent"
    },
    raw.project || {}
  );
  if (!project.updatedAt) project.updatedAt = now;

  return {
    schemaVersion: raw.schemaVersion || "1.0",
    project,
    agentRun: Object.assign(
      {
        taskTitle: "Running agent task",
        branch: "",
        status: "running",
        startedAt: now,
        filesInScope: []
      },
      raw.agentRun || {}
    ),
    questions: raw.questions,
    answers: raw.answers && typeof raw.answers === "object" ? raw.answers : {},
    learnList: Array.isArray(raw.learnList) ? raw.learnList : [],
    guardrails: Array.isArray(raw.guardrails) ? raw.guardrails : []
  };
}

function normalizePuzzlePayload(raw) {
  assert(raw && typeof raw === "object" && !Array.isArray(raw), "Payload must be a JSON object.");
  const conns = Array.isArray(raw.connections) ? raw.connections : [];
  const words = Array.isArray(raw.words) ? raw.words : [];
  const riddles = Array.isArray(raw.riddles) ? raw.riddles : [];
  assert(conns.length + words.length + riddles.length > 0, "wait-puzzle payload must include at least one non-empty array among connections[], words[], or riddles[].");

  conns.forEach((board, bi) => {
    const bLabel = `connections[${bi}] (${board && board.id ? board.id : "missing id"})`;
    assert(board && typeof board === "object", `${bLabel} must be an object.`);
    assert(Array.isArray(board.groups) && board.groups.length === 4, `${bLabel} must have exactly 4 groups.`);
    const seen = new Set();
    board.groups.forEach((g, gi) => {
      assert(g && Array.isArray(g.items) && g.items.length === 4, `${bLabel}.groups[${gi}] must have exactly 4 items.`);
      g.items.forEach((it) => {
        assert(typeof it === "string" && it.trim(), `${bLabel}.groups[${gi}] contains empty item.`);
        const key = it.trim().toLowerCase();
        assert(!seen.has(key), `${bLabel} contains duplicate item "${it}". Connections boards require 16 unique strings.`);
        seen.add(key);
      });
    });
  });

  words.forEach((w, wi) => {
    const wLabel = `words[${wi}] (${w && w.id ? w.id : "missing id"})`;
    assert(w && typeof w.answer === "string" && /^[A-Z]{5}$/.test(w.answer), `${wLabel}.answer must be exactly 5 uppercase A-Z letters.`);
  });

  riddles.forEach((r, ri) => {
    const rLabel = `riddles[${ri}] (${r && r.id ? r.id : "missing id"})`;
    assert(r && typeof r.prompt === "string" && r.prompt.trim(), `${rLabel} missing prompt.`);
    assert(Array.isArray(r.acceptedAnswers) && r.acceptedAnswers.length > 0, `${rLabel} must have non-empty acceptedAnswers[].`);
  });

  const now = new Date().toISOString();
  const project = Object.assign(
    {
      name: "Idle Break · Agent Wait-Time Puzzles",
      subtitle: "Fresh LLM puzzles while your agent runs",
      updatedAt: now,
      updatedBy: "coding-agent"
    },
    raw.project || {}
  );
  if (!project.updatedAt) project.updatedAt = now;

  return {
    schemaVersion: raw.schemaVersion || "1.0",
    project,
    agentTask: Object.assign(
      {
        title: "Running agent task",
        detail: "Enjoy a quick puzzle while background work completes.",
        status: "running",
        startedAt: now,
        etaMinutes: 5
      },
      raw.agentTask || {}
    ),
    connections: conns,
    words,
    riddles,
    stats: Object.assign(
      { solvedConnections: 0, solvedWords: 0, solvedRiddles: 0, streak: 0 },
      raw.stats || {}
    ),
    guardrails: Array.isArray(raw.guardrails) ? raw.guardrails : []
  };
}

function readPayloadText(payloadArg) {
  assert(payloadArg, "Missing required --payload <jsonFile|-> argument.");
  if (payloadArg === "-") {
    return fs.readFileSync(0, "utf8");
  }
  return fs.readFileSync(path.resolve(process.cwd(), payloadArg), "utf8");
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
  if (args.help) {
    usage();
    return;
  }
  if (!SUPPORTED.has(args.slate)) {
    console.error(`Error: --slate must be one of: ${Array.from(SUPPORTED).join(", ")}`);
    process.exit(1);
  }

  let parsed;
  try {
    const rawText = readPayloadText(args.payload);
    parsed = JSON.parse(rawText);
  } catch (err) {
    console.error(`Failed to read/parse JSON payload: ${err.message}`);
    process.exit(1);
  }

  let normalized;
  try {
    normalized = args.slate === "codebase-quiz"
      ? normalizeQuizPayload(parsed)
      : normalizePuzzlePayload(parsed);
  } catch (err) {
    console.error(`Payload validation failed: ${err.message}`);
    process.exit(1);
  }

  const outDir = path.resolve(process.cwd(), args.dir);
  fs.mkdirSync(outDir, { recursive: true });

  const outJs = path.join(outDir, `${args.slate}.js`);
  const jsText = `(window.__AGENT_SLATES__ ||= {})[${JSON.stringify(args.slate)}] = ${JSON.stringify(normalized, null, 2)};\n`;
  fs.writeFileSync(outJs, jsText, "utf8");
  console.log(`SEEDED ${path.relative(process.cwd(), outJs) || outJs}`);

  const outHtml = path.join(outDir, `${args.slate}.html`);
  if (args.copyHtml) {
    const srcHtml = path.join(REPO_ROOT, "slates", `${args.slate}.html`);
    if (!fs.existsSync(srcHtml)) {
      console.error(`Template HTML not found: ${srcHtml}`);
      process.exit(1);
    }
    if (path.resolve(srcHtml) !== path.resolve(outHtml)) {
      fs.copyFileSync(srcHtml, outHtml);
      console.log(`COPIED ${path.relative(process.cwd(), outHtml) || outHtml}`);
    }
  }

  if (fs.existsSync(outHtml)) {
    console.log(`OPEN   ${pathToFileURL(outHtml).href}`);
  }
}

main();
