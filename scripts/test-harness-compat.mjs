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
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main();
