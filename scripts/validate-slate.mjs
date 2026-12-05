#!/usr/bin/env node
/**
 * Zero-dependency validator for Agent Slates v1 (.html slates and .js data files).
 *
 * Usage:
 *   node scripts/validate-slate.mjs starter-slate.html slates/adr-atlas.html
 *   node scripts/validate-slate.mjs path/to/adr-atlas.js
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";

const REQUIRED_MANIFEST_FIELDS = [
  "specVersion",
  "id",
  "name",
  "version",
  "schemaVersion",
  "description",
  "dataFile",
  "activation",
  "agentsBlockId",
];

const REQUIRED_INSTRUCTION_HEADINGS = [
  "## INSTALL",
  "## UPGRADE",
  "## SCHEMA",
  "## AGENTS.MD BLOCK",
  "## VALIDATE",
  "## UNINSTALL",
];

const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATA_PREFIX_RE = /^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\["([^"]+)"\]\s*=\s*/;
const SOFT_MAX_BYTES = 600 * 1024;

function fail(errors, msg) {
  errors.push(msg);
}

function getHtmlAttr(attrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const m = String(attrs || "").match(re);
  if (!m) return null;
  const raw = m[1] !== undefined ? m[1] : m[2];
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function sha256Hex(str) {
  return crypto.createHash("sha256").update(String(str), "utf8").digest("hex");
}

function maskMetadataScripts(raw) {
  return String(raw).replace(
    /<script\b[^>]*\btype=["'](?:application\/json|text\/markdown)["'][^>]*>[\s\S]*?<\/script>/gi,
    (m) => " ".repeat(m.length)
  );
}

function validateHtmlSlate(filePath) {
  const errors = [];
  const warnings = [];
  const raw = fs.readFileSync(filePath, "utf8");
  const baseName = path.basename(filePath, ".html");

  // 1. Offline CSP check
  const cspMatch = raw.match(
    /<meta\s+http-equiv=(?:"Content-Security-Policy"|'Content-Security-Policy')\s+content=(?:"([^"]+)"|'([^']+)')/i
  );
  if (!cspMatch) {
    fail(errors, "Missing offline Content-Security-Policy <meta> tag.");
  } else {
    const csp = cspMatch[1] || cspMatch[2] || "";
    if (!/connect-src\s+'none'/i.test(csp)) {
      fail(errors, "CSP must enforce connect-src 'none'.");
    }
    if (!/object-src\s+'none'/i.test(csp)) {
      fail(errors, "CSP must enforce object-src 'none'.");
    }
    if (/https?:/i.test(csp)) {
      fail(errors, "CSP must not allow external http:/https: origins.");
    }
    if (/unsafe-eval/i.test(csp)) {
      fail(errors, "CSP must not allow 'unsafe-eval'.");
    }
  }

  // 2. Reject external <script src="http..."> or <link href="http...">
  if (/<(script|link)\b[^>]+(src|href)=["']https?:\/\//i.test(raw)) {
    fail(errors, "External http(s) <script> or <link> detected; slates must be 100% self-contained.");
  }

  // 3. Manifest validation
  const manifestMatch = raw.match(
    /<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i
  );
  let manifest = null;
  if (!manifestMatch) {
    fail(errors, 'Missing <script type="application/json" id="agent-slate-manifest"> block.');
  } else {
    try {
      manifest = JSON.parse(manifestMatch[1].trim());
    } catch (err) {
      fail(errors, `Invalid JSON in #agent-slate-manifest: ${err.message}`);
    }
  }

  if (manifest) {
    for (const field of REQUIRED_MANIFEST_FIELDS) {
      if (manifest[field] == null || manifest[field] === "") {
        fail(errors, `Manifest missing required field "${field}".`);
      }
    }
    if (manifest.specVersion !== "1.0") {
      fail(errors, `Unsupported specVersion "${manifest.specVersion}" (expected "1.0").`);
    }
    if (manifest.id && !KEBAB_RE.test(manifest.id)) {
      fail(errors, `Manifest id "${manifest.id}" must be lowercase kebab-case.`);
    }
    if (manifest.id && manifest.id !== baseName) {
      warnings.push(`Filename "${baseName}.html" differs from manifest.id "${manifest.id}".`);
    }
    if (manifest.activation && !["always", "on-demand"].includes(manifest.activation)) {
      fail(errors, `Manifest activation must be "always" or "on-demand" (got "${manifest.activation}").`);
    }
    if (manifest.id && manifest.agentsBlockId !== `agent-slate:${manifest.id}`) {
      fail(errors, `Manifest agentsBlockId should be "agent-slate:${manifest.id}".`);
    }
    if (manifest.id && manifest.dataFile !== `./${manifest.id}.js`) {
      warnings.push(`Manifest dataFile "${manifest.dataFile}" does not match "./${manifest.id}.js".`);
    }
  }

  // 4. Embedded LLM instructions validation
  const instrMatch = raw.match(
    /<script\s+type=["']text\/markdown["']\s+id=["']llm-install-instructions["']\s*>([\s\S]*?)<\/script>/i
  );
  if (!instrMatch) {
    fail(errors, 'Missing <script type="text/markdown" id="llm-install-instructions"> block.');
  } else {
    const instr = instrMatch[1];
    for (const heading of REQUIRED_INSTRUCTION_HEADINGS) {
      if (!instr.includes(heading)) {
        fail(errors, `#llm-install-instructions missing required heading "${heading}".`);
      }
    }
    if (manifest?.agentsBlockId) {
      const startMarker = `<!-- ${manifest.agentsBlockId}:start -->`;
      const endMarker = `<!-- ${manifest.agentsBlockId}:end -->`;
      const headingMatch = instr.match(/^## AGENTS\.MD BLOCK\s*$/m);
      const blockScope = headingMatch ? instr.slice(headingMatch.index) : instr;
      if (!blockScope.includes(startMarker) || !blockScope.includes(endMarker)) {
        fail(errors, `#llm-install-instructions missing fenced AGENTS.md markers (${startMarker} ... ${endMarker}) under ## AGENTS.MD BLOCK.`);
      } else if (manifest.activation === "on-demand") {
        const startIdx = blockScope.indexOf(startMarker) + startMarker.length;
        const endIdx = blockScope.indexOf(endMarker, startIdx);
        const block = blockScope.slice(startIdx, endIdx).trim();
        const nonEmptyLines = block.split("\n").filter((l) => l.trim().length > 0);
        if (nonEmptyLines.length > 4) {
          warnings.push(`On-demand AGENTS.md block has ${nonEmptyLines.length} lines (Spec recommends 1–4 lines).`);
        }
      }
    }
  }

  // 4b. Vendored Library Integrity & Direct-Editability checks
  const scriptScanRaw = maskMetadataScripts(raw);
  const vendorTags = [];
  const vendorTagRe = /<script\b([^>]*\bdata-vendor=[^>]*)>([\s\S]*?)<\/script>/gi;
  let vmMatch;
  while ((vmMatch = vendorTagRe.exec(scriptScanRaw)) !== null) {
    vendorTags.push({
      name: getHtmlAttr(vmMatch[1], "data-vendor"),
      version: getHtmlAttr(vmMatch[1], "data-version"),
      license: getHtmlAttr(vmMatch[1], "data-license"),
      sha256Attr: getHtmlAttr(vmMatch[1], "data-sha256"),
      body: vmMatch[2],
      index: vmMatch.index,
    });
  }

  const appScriptIndexRe = /<script(?![^>]*\bsrc=)(?![^>]*\bdata-vendor=)(?![^>]*\btype=["'](?:application\/json|text\/markdown)["'])[^>]*>[\s\S]*?<\/script>/gi;
  let lastAppScriptIdx = -1;
  let am;
  while ((am = appScriptIndexRe.exec(scriptScanRaw)) !== null) {
    lastAppScriptIdx = am.index;
  }

  if (manifest && manifest.vendor !== undefined && !Array.isArray(manifest.vendor)) {
    fail(errors, 'Manifest "vendor" field must be an array.');
  }

  const manifestVendors = Array.isArray(manifest?.vendor) ? manifest.vendor : [];
  if (vendorTags.length > 0 && manifestVendors.length === 0) {
    fail(errors, 'Inlined <script data-vendor> tag(s) found, but manifest.vendor is missing or empty.');
  }

  if (manifestVendors.length > 0) {
    if (vendorTags.length !== manifestVendors.length) {
      fail(
        errors,
        `Vendor count mismatch: manifest declares ${manifestVendors.length} vendor(s), but HTML contains ${vendorTags.length} <script data-vendor> tag(s).`
      );
    }
    const bodyOpenIdx = raw.search(/<body\b[^>]*>/i);
    const instrEndIdx = instrMatch ? instrMatch.index + instrMatch[0].length : -1;
    const seenVendorNames = new Set();

    for (const entry of manifestVendors) {
      if (!entry || typeof entry !== "object" || !entry.name || !entry.version || !entry.license) {
        fail(errors, 'Each manifest.vendor entry must include "name", "version", and "license".');
        continue;
      }
      if (seenVendorNames.has(entry.name)) {
        fail(errors, `Duplicate manifest.vendor entry for "${entry.name}".`);
        continue;
      }
      seenVendorNames.add(entry.name);

      if (!entry.sha256 || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
        fail(errors, `manifest.vendor "${entry.name}" missing valid 64-char lowercase hex sha256.`);
        continue;
      }

      const tag = vendorTags.find((t) => t.name === entry.name);
      if (!tag) {
        fail(errors, `Missing <script data-vendor="${entry.name}"> tag declared in manifest.vendor.`);
        continue;
      }

      const canonicalBody = tag.body.replace(/\r\n/g, "\n").trim();
      const actualSha = sha256Hex(canonicalBody);
      if (actualSha !== entry.sha256) {
        fail(
          errors,
          `Vendor "${entry.name}" sha256 mismatch (manifest ${entry.sha256.slice(0, 12)}... vs actual ${actualSha.slice(0, 12)}...).`
        );
      }
      if (tag.sha256Attr !== null && tag.sha256Attr !== actualSha) {
        fail(
          errors,
          `Vendor "${entry.name}" data-sha256 attribute mismatch (${tag.sha256Attr.slice(0, 12)}... vs actual ${actualSha.slice(0, 12)}...).`
        );
      }

      if (bodyOpenIdx === -1 || tag.index <= bodyOpenIdx || (instrEndIdx !== -1 && tag.index <= instrEndIdx)) {
        fail(
          errors,
          `Vendor script "${entry.name}" must be placed inside <body> after #llm-install-instructions.`
        );
      }
      if (lastAppScriptIdx !== -1 && tag.index > lastAppScriptIdx) {
        fail(
          errors,
          `Vendor script "${entry.name}" must appear before the main application <script>.`
        );
      }
    }

    const requiredMarkers = [
      "<!-- agent-slate:vendor:start -->",
      "<!-- agent-slate:vendor:end -->",
      "<!-- agent-slate:app:start -->",
      "<!-- agent-slate:app:end -->",
    ];
    for (const marker of requiredMarkers) {
      if (!raw.includes(marker)) {
        warnings.push(`Vendored slate missing direct-edit zone marker "${marker}".`);
      }
    }
    if (instrMatch && !/DIRECT EDITING/i.test(instrMatch[1])) {
      warnings.push('Vendored slate #llm-install-instructions should include a "## DIRECT EDITING" section.');
    }
  }

  // 5. Syntax-check inline executable <script> tags
  const scriptRe = /<script(?![^>]*\bsrc=)(?![^>]*\btype=["'](?:application\/json|text\/markdown)["'])([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  let scriptIdx = 0;
  while ((m = scriptRe.exec(scriptScanRaw)) !== null) {
    scriptIdx++;
    const attrs = m[1] || "";
    const code = m[2] || "";
    const vName = getHtmlAttr(attrs, "data-vendor");
    const label = vName ? `vendor:${vName}` : `inline-script-${scriptIdx}`;
    try {
      new vm.Script(code, { filename: `${filePath}#${label}` });
    } catch (err) {
      fail(errors, `Inline JS syntax error in ${label}: ${err.message}`);
    }
  }
  if (scriptIdx === 0) {
    warnings.push("No executable inline <script> block found.");
  }

  // 6. Soft file size budget warning
  const sizeBytes = Buffer.byteLength(raw, "utf8");
  if (sizeBytes > SOFT_MAX_BYTES) {
    warnings.push(
      `Slate file size is ${Math.round(sizeBytes / 1024)} KB (exceeds 600 KB soft budget; consider tree-shaking vendored libraries).`
    );
  }

  return { kind: "html", id: manifest?.id || baseName, errors, warnings };
}

function validateJsData(filePath) {
  const errors = [];
  const warnings = [];
  const raw = fs.readFileSync(filePath, "utf8");
  const prefixMatch = raw.match(DATA_PREFIX_RE);
  if (!prefixMatch) {
    fail(errors, 'Data file must start with: (window.__AGENT_SLATES__ ||= {})["<id>"] = { ... };');
    return { kind: "js", id: path.basename(filePath, ".js"), errors, warnings };
  }

  const slateId = prefixMatch[1];
  const jsonBody = raw.replace(DATA_PREFIX_RE, "").replace(/;\s*$/, "");
  let data = null;
  try {
    data = JSON.parse(jsonBody);
  } catch (err) {
    fail(errors, `Strict JSON parse error: ${err.message}`);
    return { kind: "js", id: slateId, errors, warnings };
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    fail(errors, "Top-level data payload must be a JSON object.");
  } else {
    if (!data.schemaVersion) warnings.push('Missing top-level "schemaVersion".');
    if (slateId !== "workspace" && !data.project) {
      warnings.push('Missing top-level "project" metadata object.');
    }
    if (jsonBody.split("\n").length <= 2 && jsonBody.length > 500) {
      warnings.push("Data file appears minified onto one line; Spec v1 recommends 2-space pretty-printed JSON for clean git diffs.");
    }
  }

  return { kind: "js", id: slateId, errors, warnings };
}

const targets = process.argv.slice(2);
if (!targets.length) {
  console.error("Usage: node scripts/validate-slate.mjs <file.html|file.js> [...]");
  process.exit(2);
}

let failed = 0;
for (const target of targets) {
  if (!fs.existsSync(target)) {
    console.error(`FAIL  ${target}\n  - File not found`);
    failed++;
    continue;
  }
  const ext = path.extname(target).toLowerCase();
  const res = ext === ".html" ? validateHtmlSlate(target) : ext === ".js" ? validateJsData(target) : null;
  if (!res) {
    console.error(`FAIL  ${target}\n  - Unsupported extension "${ext}" (expected .html or .js)`);
    failed++;
    continue;
  }
  if (res.errors.length) {
    failed++;
    console.error(`FAIL  ${target} (${res.kind}: ${res.id})`);
    res.errors.forEach((e) => console.error(`  - ERROR: ${e}`));
  } else {
    console.log(`PASS  ${target} (${res.kind}: ${res.id})`);
  }
  res.warnings.forEach((w) => console.warn(`  - WARN:  ${w}`));
}

process.exit(failed ? 1 : 0);
