#!/usr/bin/env node
/**
 * Zero-dependency multi-file packer & unpacker for Agent Slates v1.
 *
 * Usage:
 *   node scripts/pack-slate.mjs <srcDir> [--out <file.html>] [--no-validate]
 *   node scripts/pack-slate.mjs --unpack <slate.html> --out <srcDir>
 *   node scripts/pack-slate.mjs --init <srcDir> --id <kebab-id> [--name "<Title>"]
 *   node scripts/pack-slate.mjs --add-vendor <srcDir> --pkg <npm[@ver]> [--global <Name>] [--entry <relPath>] [--tree-shake "<esmExports>"]
 *   node scripts/pack-slate.mjs --add-vendor-file <srcDir> --file <local.js> --name <lib> --version <ver> --license <lic> [--global <Name>]
 *   node scripts/pack-slate.mjs --all [--no-validate]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const VALIDATOR_PATH = path.join(__dirname, "validate-slate.mjs");

const OFFLINE_CSP =
  "default-src 'self' file: 'unsafe-inline' data:; img-src 'self' file: data: blob:; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none';";

function usage() {
  console.log(`Usage:
  node scripts/pack-slate.mjs <srcDir> [--out <file.html>] [--no-validate]
  node scripts/pack-slate.mjs --unpack <slate.html> --out <srcDir>
  node scripts/pack-slate.mjs --init <srcDir> --id <kebab-id> [--name "<Title>"]
  node scripts/pack-slate.mjs --add-vendor <srcDir> --pkg <npm[@ver]> [--global <Name>] [--entry <relPath>] [--tree-shake "<esmExports>"]
  node scripts/pack-slate.mjs --add-vendor-file <srcDir> --file <local.js> --name <lib> --version <ver> --license <lic> [--global <Name>]
  node scripts/pack-slate.mjs --all [--no-validate]`);
}

function escapeClosingScript(text) {
  return String(text).replace(/<\/script/gi, "<\\/script");
}

function canonicalizeVendorCode(raw) {
  return escapeClosingScript(String(raw).replace(/\r\n/g, "\n")).trim();
}

function sha256Hex(text) {
  return crypto.createHash("sha256").update(String(text), "utf8").digest("hex");
}

function escapeAttr(val) {
  return String(val == null ? "" : val)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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

function escapeHtmlText(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readRequired(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required ${label}: ${filePath}`);
  }
  return fs.readFileSync(filePath, "utf8");
}

function runValidator(htmlPath) {
  execFileSync(process.execPath, [VALIDATOR_PATH, htmlPath], { stdio: "inherit" });
}

function packSourceDir(srcDir, outArg, skipValidate) {
  const absSrc = path.resolve(srcDir);
  const manifestRaw = readRequired(path.join(absSrc, "manifest.json"), "manifest.json");
  const manifest = JSON.parse(manifestRaw);
  if (!manifest.id || !manifest.name) {
    throw new Error('manifest.json must include "id" and "name".');
  }

  const instructions = readRequired(path.join(absSrc, "instructions.md"), "instructions.md");
  const styles = readRequired(path.join(absSrc, "styles.css"), "styles.css");
  const bodyHtml = readRequired(path.join(absSrc, "body.html"), "body.html").trimEnd();
  let appJs = readRequired(path.join(absSrc, "app.js"), "app.js");

  const metaPath = path.join(absSrc, "meta.json");
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};

  // Process optional vendored libraries under src/<id>/vendor/
  const vendorTags = [];
  if (manifest.vendor !== undefined) {
    if (!Array.isArray(manifest.vendor)) {
      throw new Error('manifest.json "vendor" field must be an array.');
    }
    const stampedVendor = [];
    for (const entry of manifest.vendor) {
      if (!entry || typeof entry !== "object" || !entry.name || !entry.version || !entry.license) {
        throw new Error('Each manifest.vendor entry must include "name", "version", and "license".');
      }
      const relFile = entry.file || `${entry.name}.js`;
      const vendorPath = path.join(absSrc, "vendor", relFile);
      if (!fs.existsSync(vendorPath)) {
        throw new Error(`Missing vendored library file: ${vendorPath}`);
      }
      const rawVendor = fs.readFileSync(vendorPath, "utf8");
      const canonical = canonicalizeVendorCode(rawVendor);
      const bytes = Buffer.byteLength(canonical, "utf8");
      const sha256 = sha256Hex(canonical);

      const stamped = {
        name: entry.name,
        version: entry.version,
        license: entry.license,
        ...(entry.global ? { global: entry.global } : {}),
        file: relFile,
        bytes,
        sha256,
      };
      stampedVendor.push(stamped);

      const globalAttr = entry.global ? ` data-global="${escapeAttr(entry.global)}"` : "";
      vendorTags.push(
        `  <script data-vendor="${escapeAttr(entry.name)}" data-version="${escapeAttr(entry.version)}" data-license="${escapeAttr(entry.license)}"${globalAttr} data-file="${escapeAttr(relFile)}" data-sha256="${sha256}">\n${canonical}\n  </script>`
      );
    }
    manifest.vendor = stampedVendor;
  }

  const demoPath = path.join(absSrc, "demo-data.json");
  if (fs.existsSync(demoPath)) {
    const demoObj = JSON.parse(fs.readFileSync(demoPath, "utf8"));
    const formattedDemo = JSON.stringify(demoObj, null, 2)
      .split("\n")
      .map((line, idx) => (idx === 0 ? line : `      ${line}`))
      .join("\n");
    if (appJs.includes("/*__DEMO_DATA__*/")) {
      appJs = appJs.replace("/*__DEMO_DATA__*/", formattedDemo);
    } else if (!/\bconst\s+DEMO_DATA\b/.test(appJs)) {
      if (/\(function\s*\(\)\s*\{/.test(appJs)) {
        appJs = appJs.replace(
          /(\(function\s*\(\)\s*\{\r?\n)/,
          `$1      const DEMO_DATA = ${formattedDemo};\n\n`
        );
      } else {
        appJs = `const DEMO_DATA = ${formattedDemo};\n\n${appJs}`;
      }
    }
  }

  if (/<\/script>/i.test(styles) || /<\/script>/i.test(appJs)) {
    throw new Error("styles.css and app.js must not contain raw </script> tags.");
  }

  const title = meta.title || `${manifest.name} · Agent Slates v1`;
  const dataScriptSrcs =
    Array.isArray(meta.dataScriptSrcs) && meta.dataScriptSrcs.length
      ? meta.dataScriptSrcs
      : ["./workspace.js", manifest.dataFile || `./${manifest.id}.js`];

  const dataScriptTags = dataScriptSrcs
    .map((src) => `  <script src="${escapeAttr(src)}"></script>`)
    .join("\n");

  const manifestBlock = escapeClosingScript(JSON.stringify(manifest, null, 2));
  const instructionsBlock = escapeClosingScript(instructions.trimEnd());
  const cleanAppJs = appJs.replace(/^\n+/, "").replace(/\s+$/, "");

  const vendorSection = vendorTags.length
    ? `\n<!-- agent-slate:vendor:start -->
<!-- READ-ONLY VENDORED LIBRARIES (DO NOT EDIT — verified by SHA-256 in #agent-slate-manifest).
     Skip straight to "agent-slate:app:start" to edit this slate's application logic. -->
${vendorTags.join("\n")}
<!-- agent-slate:vendor:end -->\n`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="${OFFLINE_CSP}" />
  <title>${escapeHtmlText(title)}</title>

  <script type="application/json" id="agent-slate-manifest">
${manifestBlock}
  </script>

  <script type="text/markdown" id="llm-install-instructions">
${instructionsBlock}
  </script>

<!-- agent-slate:styles:start -->
  <style>
${styles.trim()}
  </style>
<!-- agent-slate:styles:end -->
</head>
<body>
<!-- agent-slate:body:start -->
${bodyHtml}
<!-- agent-slate:body:end -->

<!-- agent-slate:data:start -->
${dataScriptTags}
<!-- agent-slate:data:end -->
${vendorSection}
<!-- agent-slate:app:start -->
  <script>
${cleanAppJs}
  </script>
<!-- agent-slate:app:end -->
</body>
</html>
`;

  const outPath = path.resolve(
    outArg || path.join(REPO_ROOT, "slates", `${manifest.id}.html`)
  );
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, "utf8");
  console.log(`PACKED ${path.relative(REPO_ROOT, absSrc)} -> ${path.relative(REPO_ROOT, outPath)}`);

  if (!skipValidate) {
    runValidator(outPath);
  }
  return outPath;
}

function unpackHtmlSlate(slatePath, outDir) {
  const absSlate = path.resolve(slatePath);
  const absOut = path.resolve(outDir);
  const raw = readRequired(absSlate, "slate HTML");

  const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i);
  const manifestMatch = raw.match(
    /<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i
  );
  const instrMatch = raw.match(
    /<script\s+type=["']text\/markdown["']\s+id=["']llm-install-instructions["']\s*>([\s\S]*?)<\/script>/i
  );
  const styleMatch = raw.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  const headCloseIdx = raw.toLowerCase().indexOf("</head>");
  const bodyOpenMatch = (headCloseIdx >= 0 ? raw.slice(headCloseIdx) : raw).match(/<body\b[^>]*>/i);
  const bodyCloseIdx = raw.toLowerCase().lastIndexOf("</body>");
  let rawBodySlice = null;
  if (bodyOpenMatch && bodyCloseIdx !== -1) {
    const startAfterTag = (headCloseIdx >= 0 ? headCloseIdx : 0) + bodyOpenMatch.index + bodyOpenMatch[0].length;
    if (bodyCloseIdx >= startAfterTag) {
      rawBodySlice = raw.slice(startAfterTag, bodyCloseIdx);
    }
  }

  if (!manifestMatch || !instrMatch || !styleMatch || rawBodySlice === null) {
    throw new Error(`Could not locate all required blocks in ${slatePath}`);
  }

  const manifest = JSON.parse(manifestMatch[1].trim());
  let strippedBody = rawBodySlice;

  // 1. Peel out any <script data-vendor="...">...</script> into vendor/<file>
  const vendorFiles = [];
  const vendorScriptRe = /<script\b([^>]*\bdata-vendor=[^>]*)>([\s\S]*?)<\/script>/gi;
  strippedBody = strippedBody.replace(vendorScriptRe, (_, attrs, code) => {
    const vName = getHtmlAttr(attrs, "data-vendor") || "vendor";
    const vFile = path.basename(getHtmlAttr(attrs, "data-file") || `${vName}.js`);
    const canonical = String(code).replace(/\r\n/g, "\n").trim();
    vendorFiles.push({ vName, vFile, code: canonical });
    return "";
  });

  // 2. Peel out remaining inline executable app scripts
  const inlineScriptRe = /<script(?![^>]*\bsrc=)(?![^>]*\bdata-vendor=)(?![^>]*\btype=["'](application\/json|text\/markdown)["'])[^>]*>([\s\S]*?)<\/script>/gi;
  const inlineScripts = [];
  strippedBody = strippedBody.replace(inlineScriptRe, (_, _t, code) => {
    inlineScripts.push(code);
    return "";
  });

  // 3. Peel out external data <script src="..."> tags
  const dataScriptSrcs = [];
  strippedBody = strippedBody.replace(/^\s*<script\s+src=["']([^"']+)["'][^>]*>\s*<\/script>\s*$/gim, (_, src) => {
    dataScriptSrcs.push(src);
    return "";
  });

  // 4. Strip packer zone comments so repeated unpack -> pack is lossless & clean
  strippedBody = strippedBody
    .replace(/^\s*<!--\s*agent-slate:(?:styles|body|data|vendor|app):(?:start|end)\s*-->\s*$/gim, "")
    .replace(/^\s*<!--\s*READ-ONLY VENDORED LIBRARIES[\s\S]*?-->\s*$/gim, "");

  const decodedTitle = (titleMatch ? titleMatch[1].trim() : `${manifest.name} · Agent Slates v1`)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

  fs.mkdirSync(absOut, { recursive: true });
  fs.writeFileSync(path.join(absOut, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "instructions.md"), instrMatch[1].replace(/^\n+/, "").trimEnd() + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "styles.css"), styleMatch[1].replace(/^\n+/, "").trimEnd() + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "body.html"), strippedBody.replace(/^\n+/, "").trimEnd() + "\n", "utf8");
  fs.writeFileSync(path.join(absOut, "app.js"), inlineScripts.join("\n\n").replace(/^\n+/, "").trimEnd() + "\n", "utf8");
  fs.writeFileSync(
    path.join(absOut, "meta.json"),
    JSON.stringify({ title: decodedTitle, dataScriptSrcs }, null, 2) + "\n",
    "utf8"
  );

  if (vendorFiles.length > 0) {
    const vendorDir = path.join(absOut, "vendor");
    fs.mkdirSync(vendorDir, { recursive: true });
    for (const vf of vendorFiles) {
      fs.writeFileSync(path.join(vendorDir, vf.vFile), vf.code + "\n", "utf8");
    }
  }

  console.log(`UNPACKED ${slatePath} -> ${outDir}${vendorFiles.length ? ` (+${vendorFiles.length} vendor file(s))` : ""}`);
}

function initSourceDir(srcDir, id, customName) {
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error("--init requires a valid kebab-case --id <slate-id>.");
  }
  const starterPath = path.join(REPO_ROOT, "starter-slate.html");
  unpackHtmlSlate(starterPath, srcDir);

  const absDir = path.resolve(srcDir);
  const titleName =
    customName ||
    id
      .split("-")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(" ");

  const manifestPath = path.join(absDir, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.id = id;
  manifest.name = titleName;
  manifest.version = "1.0.0";
  manifest.dataFile = `./${id}.js`;
  manifest.agentsBlockId = `agent-slate:${id}`;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const metaPath = path.join(absDir, "meta.json");
  fs.writeFileSync(
    metaPath,
    JSON.stringify(
      {
        title: `${titleName} · Agent Slates v1`,
        dataScriptSrcs: ["./workspace.js", `./${id}.js`]
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  const instrPath = path.join(absDir, "instructions.md");
  let instr = fs.readFileSync(instrPath, "utf8");
  instr = instr
    .replace(/starter-slate/g, id)
    .replace(/Starter Slate/g, titleName)
    .replace(/v\d+\.\d+\.\d+/g, "v1.0.0");
  fs.writeFileSync(instrPath, instr, "utf8");

  console.log(`INITIALIZED split slate source in ${srcDir} (id: ${id})`);
}

function upsertVendorIntoSource(srcDir, { name, version, license, globalName, fileName, rawCode }) {
  const absDir = path.resolve(srcDir);
  const manifestPath = path.join(absDir, "manifest.json");
  const manifest = JSON.parse(readRequired(manifestPath, "manifest.json"));

  const canonical = canonicalizeVendorCode(rawCode);
  new vm.Script(canonical, { filename: fileName });

  const vendorDir = path.join(absDir, "vendor");
  fs.mkdirSync(vendorDir, { recursive: true });
  const safeFile = path.basename(fileName);
  fs.writeFileSync(path.join(vendorDir, safeFile), canonical + "\n", "utf8");

  const bytes = Buffer.byteLength(canonical, "utf8");
  const sha256 = sha256Hex(canonical);
  const entry = {
    name,
    version,
    license,
    ...(globalName ? { global: globalName } : {}),
    file: safeFile,
    bytes,
    sha256,
  };

  manifest.vendor = Array.isArray(manifest.vendor) ? manifest.vendor : [];
  const existingIdx = manifest.vendor.findIndex((v) => v && v.name === name);
  if (existingIdx >= 0) manifest.vendor[existingIdx] = entry;
  else manifest.vendor.push(entry);

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  const instrPath = path.join(absDir, "instructions.md");
  if (fs.existsSync(instrPath)) {
    const instrRaw = fs.readFileSync(instrPath, "utf8");
    if (!/^##\s+DIRECT EDITING\b/im.test(instrRaw)) {
      const globalHint = globalName ? ` (global \`window.${globalName}\`)` : "";
      const block = [
        "",
        "--------------------------------------------------------------------------------",
        "## DIRECT EDITING",
        "--------------------------------------------------------------------------------",
        `This slate vendors read-only libraries under \`<!-- agent-slate:vendor:start -->\`${globalHint}.`,
        "Do NOT edit minified vendor script tags (verified by SHA-256 in `#agent-slate-manifest`).",
        "To customize UI, CSS, or app logic directly in a standalone `.html` copy, jump",
        "straight to the zone markers: `agent-slate:styles:start`,",
        "`agent-slate:body:start`, and `agent-slate:app:start`.",
        "",
      ].join("\n");
      fs.writeFileSync(instrPath, instrRaw.replace(/\s*$/, "\n") + block, "utf8");
    }
  }

  return { absDir, safeFile, bytes, sha256, entry };
}

function addVendorFromFile(srcDir, opts) {
  if (!opts.file || !opts.name || !opts.version || !opts.license) {
    throw new Error("--add-vendor-file requires --file, --name, --version, and --license.");
  }
  const absFile = path.resolve(opts.file);
  const rawCode = readRequired(absFile, "local vendor JS");
  const fileName = opts.outFileName || path.basename(absFile);
  const res = upsertVendorIntoSource(srcDir, {
    name: opts.name,
    version: opts.version,
    license: opts.license,
    globalName: opts.global,
    fileName,
    rawCode,
  });
  console.log(
    `ADDED VENDOR ${res.entry.name}@${res.entry.version} (${Math.round(res.bytes / 1024)} KB, sha256:${res.sha256.slice(0, 12)}...) -> ${path.relative(REPO_ROOT, res.absDir)}/vendor/${res.safeFile}`
  );
}

function extractPkgName(pkgSpec) {
  const s = String(pkgSpec || "").trim();
  if (!s) throw new Error("Empty npm package spec.");
  if (s.startsWith("@")) {
    const slash = s.indexOf("/");
    const at = s.indexOf("@", slash > 0 ? slash : 1);
    return at > 0 ? s.slice(0, at) : s;
  }
  const at = s.indexOf("@");
  return at > 0 ? s.slice(0, at) : s;
}

function resolveVendorBundleFile(pkgDir, pkgJson, explicitEntry) {
  if (explicitEntry) {
    const p = path.join(pkgDir, explicitEntry);
    if (!fs.existsSync(p)) throw new Error(`Explicit --entry not found in package: ${explicitEntry}`);
    return p;
  }
  const searchDirs = ["dist", "bundled", "lib", "umd", "build", "."];
  const candidates = [];
  for (const sub of searchDirs) {
    const d = path.join(pkgDir, sub);
    if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith(".js") || f.endsWith(".cjs.js") || f.endsWith(".esm.js")) continue;
      const rel = sub === "." ? f : `${sub}/${f}`;
      let score = 0;
      if (/\.umd\.min\.js$/i.test(f)) score = 100;
      else if (/\.min\.js$/i.test(f)) score = 90;
      else if (/\.umd\.js$/i.test(f)) score = 80;
      else if (sub === "bundled" && /\.js$/i.test(f)) score = 75;
      else if (/browser/i.test(f)) score = 60;
      if (score > 0) candidates.push({ score, path: path.join(pkgDir, rel) });
    }
  }
  for (const k of ["unpkg", "jsdelivr", "browser"]) {
    if (typeof pkgJson[k] === "string") {
      const p = path.join(pkgDir, pkgJson[k]);
      if (fs.existsSync(p) && /\.js$/i.test(p)) candidates.push({ score: 50, path: p });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  if (!candidates.length) {
    throw new Error("Could not auto-detect a browser UMD/IIFE JS build. Pass --entry <relPath> or --tree-shake \"<exports>\".");
  }
  return candidates[0].path;
}

function addVendorFromNpm(srcDir, opts) {
  if (!opts.pkg) throw new Error("--add-vendor requires --pkg <npmPkg[@ver]>.");
  const pkgName = extractPkgName(opts.pkg);
  const vendorName = opts.name || pkgName;
  const globalName = opts.global || (opts.treeShake ? "__SLATE_VENDOR__" : "");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-slates-vendor-"));
  try {
    const installArgs = ["--prefix", tmpDir, "install", "--no-audit", "--no-fund", opts.pkg];
    if (opts.treeShake) installArgs.push("esbuild");
    execFileSync("npm", installArgs, { stdio: "inherit" });

    const pkgDir = path.join(tmpDir, "node_modules", pkgName);
    const pkgJson = JSON.parse(readRequired(path.join(pkgDir, "package.json"), "package.json"));
    const version = opts.version || pkgJson.version || "0.0.0";
    const license = opts.license || (typeof pkgJson.license === "string" ? pkgJson.license : "MIT");

    let bundlePath;
    let outFileName;
    if (opts.treeShake) {
      const entryPath = path.join(tmpDir, "tree-shake-entry.js");
      fs.writeFileSync(entryPath, opts.treeShake + "\n", "utf8");
      outFileName = `${vendorName.replace(/[^a-z0-9._-]/gi, "-")}.min.js`;
      bundlePath = path.join(tmpDir, outFileName);
      const esbuildBin = path.join(tmpDir, "node_modules", ".bin", "esbuild");
      execFileSync(
        esbuildBin,
        [
          entryPath,
          "--bundle",
          "--minify",
          "--format=iife",
          `--global-name=${globalName}`,
          `--outfile=${bundlePath}`,
        ],
        { stdio: "inherit" }
      );
    } else {
      bundlePath = resolveVendorBundleFile(pkgDir, pkgJson, opts.entry);
      outFileName = path.basename(bundlePath);
    }

    const rawCode = fs.readFileSync(bundlePath, "utf8");
    const res = upsertVendorIntoSource(srcDir, {
      name: vendorName,
      version,
      license,
      globalName: globalName || undefined,
      fileName: outFileName,
      rawCode,
    });
    console.log(
      `ADDED NPM VENDOR ${res.entry.name}@${res.entry.version} (${Math.round(res.bytes / 1024)} KB, sha256:${res.sha256.slice(0, 12)}...) -> ${path.relative(REPO_ROOT, res.absDir)}/vendor/${res.safeFile}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function parseArgs(argv) {
  const opts = { positional: [], validate: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--no-validate") opts.validate = false;
    else if (a === "--all") opts.all = true;
    else if (a === "--unpack") opts.unpack = argv[++i];
    else if (a === "--init") opts.init = argv[++i];
    else if (a === "--add-vendor") opts.addVendor = argv[++i];
    else if (a === "--add-vendor-file") opts.addVendorFile = argv[++i];
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--id") opts.id = argv[++i];
    else if (a === "--name") opts.name = argv[++i];
    else if (a === "--pkg") opts.pkg = argv[++i];
    else if (a === "--file") opts.file = argv[++i];
    else if (a === "--version") opts.version = argv[++i];
    else if (a === "--license") opts.license = argv[++i];
    else if (a === "--global") opts.global = argv[++i];
    else if (a === "--entry") opts.entry = argv[++i];
    else if (a === "--tree-shake") opts.treeShake = argv[++i];
    else opts.positional.push(a);
  }
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || (process.argv.length <= 2)) {
    usage();
    process.exit(opts.help ? 0 : 2);
  }

  if (opts.init) {
    initSourceDir(opts.init, opts.id, opts.name);
  } else if (opts.addVendorFile) {
    addVendorFromFile(opts.addVendorFile, opts);
  } else if (opts.addVendor) {
    addVendorFromNpm(opts.addVendor, opts);
  } else if (opts.unpack) {
    const targetDir = opts.out || opts.positional[0];
    if (!targetDir) throw new Error("--unpack requires --out <srcDir>.");
    unpackHtmlSlate(opts.unpack, targetDir);
  } else if (opts.all) {
    const srcRoot = path.join(REPO_ROOT, "src");
    if (!fs.existsSync(srcRoot)) {
      console.log("No src/ directory found; nothing to pack.");
      process.exit(0);
    }
    const dirs = fs
      .readdirSync(srcRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(srcRoot, d.name, "manifest.json")))
      .map((d) => path.join(srcRoot, d.name));
    if (!dirs.length) {
      console.log("No split slate folders found under src/.");
      process.exit(0);
    }
    for (const d of dirs) packSourceDir(d, null, !opts.validate);
  } else {
    const srcDir = opts.positional[0];
    if (!srcDir) throw new Error("Provide <srcDir>, --unpack, --init, or --all.");
    packSourceDir(srcDir, opts.out, !opts.validate);
  }
} catch (err) {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
}
