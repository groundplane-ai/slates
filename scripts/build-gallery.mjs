#!/usr/bin/env node
/**
 * Zero-dependency Static Gallery generator for Agent Slates v1.
 * Scans starter-slate.html and slates/*.html and emits:
 *   - docs/slates-manifest.json
 *   - docs/index.html (self-contained, offline-CSP compliant editorial gallery)
 *
 * Usage:
 *   node scripts/build-gallery.mjs [--base-href ..] [--copy-slates] [--repo-url https://github.com/org/repo]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const BEACON_URL = "https://static.cloudflareinsights.com/beacon.min.js";

function galleryCsp(analyticsEnabled) {
  const analyticsPolicy = analyticsEnabled
    ? `script-src 'unsafe-inline' ${BEACON_URL}; connect-src https://cloudflareinsights.com;`
    : "connect-src 'none';";
  return `default-src 'self' file: 'unsafe-inline' data:; img-src 'self' file: data: blob:; frame-src 'self' file:; ${analyticsPolicy} form-action 'none'; object-src 'none'; base-uri 'none';`;
}

const FEATURED_SLATES = [
  {
    id: "adr-atlas",
    summary: "Force-directed D3 architecture map, ADR supersede chains, and drift flags.",
    stack: "D3.js · Canvas + SVG"
  },
  {
    id: "api-contracts",
    summary: "Cytoscape producer-to-consumer blast-radius graph, schema diffs, and SDK drift.",
    stack: "Cytoscape.js"
  },
  {
    id: "eval-scorecard",
    summary: "Chart.js Pareto frontier, suite breakdowns, and side-by-side failure diffs for LLM evals.",
    stack: "Chart.js"
  },
  {
    id: "codebase-quiz",
    summary: "Interactive quizzes seeded by your agent before a 5-minute run so you stay calibrated with the code.",
    stack: "Zero-dep · Wait-Time"
  },
  {
    id: "floorplan-studio",
    summary: "2D architectural room sketchpad with Rough.js hand-drawn and CAD blueprint modes.",
    stack: "Rough.js · Canvas"
  },
  {
    id: "orbit-arcade",
    summary: "WebGL nebula shader and 60fps gravity slingshot game with a built-in Level Lab, in one offline HTML file.",
    stack: "Zero-dep · WebGL + 2D Canvas"
  }
];

function parseArgs(argv) {
  const opts = { baseHref: "..", copySlates: false, repoUrl: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base-href") opts.baseHref = argv[++i] || "..";
    else if (a === "--copy-slates") opts.copySlates = true;
    else if (a === "--repo-url") opts.repoUrl = (argv[++i] || "").replace(/\/+$/, "");
  }
  return opts;
}

function classifyFilterGroup(manifest) {
  const id = manifest.id;
  if (id === "starter-slate") return "Starter";
  if (["floorplan-studio", "orbit-arcade", "wait-puzzle", "codebase-quiz"].includes(id)) {
    return "Interactive & Wait-Time";
  }
  if (
    [
      "status-tracker",
      "adr-atlas",
      "spec-studio",
      "audit-board",
      "rollout-tracker",
      "ui-review",
      "review-deck",
      "qa-matrix",
      "eval-scorecard",
      "slate-hub",
      "incidents",
      "api-contracts",
      "deps-radar"
    ].includes(id)
  ) {
    return "Engineering";
  }
  return "Personal & Everyday";
}

function findPreviewRelPath(id) {
  const previewsDir = path.join(REPO_ROOT, "docs", "previews");
  for (const ext of ["png", "webp"]) {
    const p = path.join(previewsDir, `${id}.${ext}`);
    if (fs.existsSync(p)) return `./previews/${id}.${ext}`;
  }
  return null;
}

function resolveDocLinks(opts) {
  if (opts.repoUrl) {
    const r = opts.repoUrl;
    return {
      repoUrl: r,
      specUrl: `${r}/blob/main/SPEC.md`,
      vendorUrl: `${r}/blob/main/docs/VENDORING.md`,
      planUrl: `${r}/blob/main/PLAN.md`,
      compatUrl: `${r}/blob/main/docs/HARNESS-COMPATIBILITY.md`
    };
  }
  if (opts.copySlates) {
    const docsDir = path.join(REPO_ROOT, "docs");
    fs.mkdirSync(docsDir, { recursive: true });
    for (const file of ["SPEC.md", "PLAN.md"]) {
      const src = path.join(REPO_ROOT, file);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(docsDir, file));
      }
    }
    return {
      repoUrl: "",
      specUrl: "./SPEC.md",
      vendorUrl: "./VENDORING.md",
      planUrl: "./PLAN.md",
      compatUrl: "./HARNESS-COMPATIBILITY.md"
    };
  }
  return {
    repoUrl: "",
    specUrl: "../SPEC.md",
    vendorUrl: "./VENDORING.md",
    planUrl: "../PLAN.md",
    compatUrl: "./HARNESS-COMPATIBILITY.md"
  };
}

function collectSlates(opts) {
  const slatesDir = path.join(REPO_ROOT, "slates");
  const candidates = [];

  if (fs.existsSync(slatesDir)) {
    const htmlFiles = fs
      .readdirSync(slatesDir)
      .filter((f) => f.endsWith(".html"))
      .sort();
    for (const f of htmlFiles) {
      candidates.push({
        absPath: path.join(slatesDir, f),
        repoRel: `slates/${f}`,
        fileName: f
      });
    }
  }

  const starterPath = path.join(REPO_ROOT, "starter-slate.html");
  if (fs.existsSync(starterPath)) {
    candidates.push({
      absPath: starterPath,
      repoRel: "starter-slate.html",
      fileName: "starter-slate.html"
    });
  }

  if (opts.copySlates) {
    const copyDir = path.join(REPO_ROOT, "docs", "slates");
    fs.mkdirSync(copyDir, { recursive: true });
    for (const c of candidates) {
      fs.copyFileSync(c.absPath, path.join(copyDir, c.fileName));
    }
  }

  const base = opts.copySlates ? "./slates" : opts.baseHref.replace(/\/+$/, "");
  const featuredRank = new Map(FEATURED_SLATES.map((f, idx) => [f.id, idx]));
  const featuredMeta = new Map(FEATURED_SLATES.map((f) => [f.id, f]));
  const entries = [];

  for (const c of candidates) {
    const raw = fs.readFileSync(c.absPath, "utf8");
    const manMatch = raw.match(
      /<script\s+type=["']application\/json["']\s+id=["']agent-slate-manifest["']\s*>([\s\S]*?)<\/script>/i
    );
    if (!manMatch) continue;
    const manifest = JSON.parse(manMatch[1].trim());
    const href = opts.copySlates ? `./slates/${c.fileName}` : `${base}/${c.repoRel}`;
    const sizeKb = Math.max(1, Math.round(Buffer.byteLength(raw, "utf8") / 1024));
    const category = classifyFilterGroup(manifest);
    const vendor = Array.isArray(manifest.vendor)
      ? manifest.vendor.map((v) => ({
          name: v.name,
          version: v.version,
          license: v.license,
          global: v.global || null,
          bytes: v.bytes || null
        }))
      : [];

    const fMeta = featuredMeta.get(manifest.id) || null;
    const vendorNames = vendor.map((v) => (v.global ? `${v.name} -> window.${v.global}` : v.name)).join(", ");

    entries.push({
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      specVersion: manifest.specVersion,
      schemaVersion: manifest.schemaVersion,
      description: manifest.description,
      shortSummary: fMeta ? fMeta.summary : manifest.description,
      stackLabel: fMeta
        ? fMeta.stack
        : vendor.length
          ? vendor.map((v) => `${v.name} ${v.version}`).join(" + ")
          : "zero-dep",
      featured: featuredRank.has(manifest.id),
      featuredOrder: featuredRank.has(manifest.id) ? featuredRank.get(manifest.id) : 999,
      activation: manifest.activation,
      dataFile: manifest.dataFile,
      vendor,
      promptActions: manifest.promptActions || [],
      tags: manifest.tags || [],
      category,
      repoPath: c.repoRel,
      fileName: c.fileName,
      href,
      preview: findPreviewRelPath(manifest.id),
      sizeKb,
      features: {
        hasTour: raw.includes("TOUR_STEPS"),
        hasChatApp: raw.includes("chat-app"),
        hasPasteReply: raw.includes("btn-paste-reply"),
        hasThemePresets: raw.includes("ui-presets"),
        isVendored: vendor.length > 0
      },
      codingAgentPrompt: `Read ${c.fileName} and install it into this repository following #llm-install-instructions.`,
      chatAppPrompt: `I'm attaching ${c.fileName}. Help me populate or update it with our details: summarize concisely, then end with ONE fenced json block preserving ids so I can click Paste AI Reply.`,
      remixPrompt: [
        `Customize ${c.fileName} directly (single-file Agent Slate, Spec v1.0).`,
        ``,
        `Rules:`,
        vendor.length
          ? `1. Preserve the offline CSP, #agent-slate-manifest, #llm-install-instructions, and the read-only vendor zone (${vendorNames}).`
          : `1. Preserve the offline CSP, #agent-slate-manifest, and #llm-install-instructions.`,
        vendor.length
          ? `2. Make UI, styling, or behavior edits strictly inside the clearly marked HTML/CSS/JS zones (<!-- agent-slate:body:start -->, <!-- agent-slate:styles:start -->, <!-- agent-slate:app:start -->), keeping window.__AGENT_SLATES__["${manifest.id}"] intact (if in a source-backed repo under src/${manifest.id}/, edit src/ and run node scripts/pack-slate.mjs src/${manifest.id}).`
          : `2. Keep the window.__AGENT_SLATES__["${manifest.id}"] data schema and Offline CSP intact, then run node scripts/validate-slate.mjs ${c.fileName}.`,
        ``,
        `Here is what I want to change:`
      ].join("\n")
    });
  }

  return entries;
}

function buildGalleryHtml(manifestIndex, docLinks, analyticsToken) {
  if (analyticsToken && !/^[a-f0-9]{32}$/i.test(analyticsToken)) {
    throw new Error("Invalid Cloudflare Web Analytics site token");
  }
  const beacon = analyticsToken
    ? `\n  <!-- Cloudflare Web Analytics --><script type='module' src='${BEACON_URL}' data-cf-beacon='{"token": "${analyticsToken}"}'></script><!-- End Cloudflare Web Analytics -->`
    : "";
  const embeddedJson = JSON.stringify(manifestIndex, null, 2).replace(/<\//g, "<\\/");
  const githubHeaderBtn = docLinks.repoUrl
    ? `<a class="nav-link" href="${docLinks.repoUrl}" target="_blank" rel="noopener">GitHub</a>`
    : "";
  const starterEntry = manifestIndex.slates.find((s) => s.id === "starter-slate");
  const starterHref = starterEntry ? starterEntry.href : "../starter-slate.html";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="${galleryCsp(!!analyticsToken)}" />
  <title>Agent Slates — Offline single-file HTML tools for coding agents</title>
  <style>
    :root {
      --bg: #fafaf9;
      --surface: #ffffff;
      --surface-2: #f4f4f2;
      --border: #e5e7eb;
      --border-strong: #d1d5db;
      --text: #111827;
      --muted: #4b5563;
      --faint: #6b7280;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --accent-soft: rgba(37, 99, 235, 0.08);
      --accent-border: rgba(37, 99, 235, 0.28);
      --shadow: 0 1px 2px rgba(17, 24, 39, 0.04);
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    html.dark {
      --bg: #0e1014;
      --surface: #161920;
      --surface-2: #1f242e;
      --border: #262c38;
      --border-strong: #374151;
      --text: #f3f4f6;
      --muted: #b4bcc8;
      --faint: #848d9e;
      --accent: #60a5fa;
      --accent-hover: #93c5fd;
      --accent-soft: rgba(96, 165, 250, 0.12);
      --accent-border: rgba(96, 165, 250, 0.34);
      --shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; background: var(--bg); color: var(--text);
      font-family: var(--font-sans); font-size: 14.5px; line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    code, pre { font-family: var(--font-mono); }

    .topbar {
      position: sticky; top: 0; z-index: 30;
      background: var(--bg); border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1120px; margin: 0 auto; padding: 12px 20px;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .wordmark {
      display: flex; align-items: baseline; gap: 10px;
      font-weight: 700; font-size: 15px; letter-spacing: -0.015em;
    }
    .wordmark-tag {
      font-family: var(--font-mono); font-size: 11.5px; font-weight: 500;
      color: var(--faint);
    }
    .nav-links { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    .nav-link { font-size: 13px; font-weight: 500; color: var(--muted); }
    .nav-link:hover { color: var(--text); }

    .container { max-width: 1120px; margin: 0 auto; padding: 36px 20px 72px; display: grid; gap: 52px; }

    .hero { display: grid; gap: 18px; }
    .hero h1 {
      margin: 0; font-size: clamp(26px, 3.6vw, 38px); line-height: 1.15;
      letter-spacing: -0.03em; font-weight: 750; max-width: 24ch;
    }
    .hero-sub { margin: 0; color: var(--muted); font-size: 16px; max-width: 66ch; }
    .hero-sub code {
      font-size: 0.88em; background: var(--surface-2); border: 1px solid var(--border);
      padding: 1px 5px; border-radius: 4px;
    }
    .hero-cta { display: flex; flex-wrap: wrap; gap: 10px; padding-top: 2px; }

    .mechanism-strip {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
      margin-top: 8px;
    }
    .mech-cell {
      background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
      padding: 12px 14px; box-shadow: var(--shadow);
    }
    .mech-file { font-family: var(--font-mono); font-size: 12.5px; font-weight: 650; color: var(--accent); }
    .mech-desc { margin-top: 4px; font-size: 13px; color: var(--muted); }

    .section { display: grid; gap: 16px; scroll-margin-top: 72px; }
    .section-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
    .section-head h2 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .section-note { font-size: 13px; color: var(--faint); margin: 0; }

    .featured-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .catalog-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }

    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
      box-shadow: var(--shadow); display: flex; flex-direction: column; overflow: visible;
    }
    .preview-frame {
      position: relative; aspect-ratio: 16 / 10; width: 100%;
      background: var(--surface-2); padding: 0; border: 0; border-bottom: 1px solid var(--border);
      border-radius: 9px 9px 0 0; overflow: hidden; cursor: pointer;
    }
    .preview-frame img {
      width: 100%; height: 100%; object-fit: cover; object-position: top left; display: block;
      transition: transform 180ms ease;
    }
    .preview-frame:hover img { transform: scale(1.015); }
    .preview-fallback {
      width: 100%; height: 100%; padding: 14px 16px;
      display: flex; flex-direction: column; justify-content: space-between;
      background: var(--surface-2);
    }
    .preview-fallback-top {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      font-family: var(--font-mono); font-size: 11px; color: var(--faint);
    }
    .preview-fallback-title { font-size: 14px; font-weight: 650; color: var(--text); }
    .preview-fallback-hint { font-size: 12px; color: var(--accent); font-weight: 600; }

    .card-body { padding: 14px 15px 15px; display: flex; flex-direction: column; gap: 9px; flex: 1; }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .card-title { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; }
    .card-meta { font-family: var(--font-mono); font-size: 11.5px; color: var(--faint); white-space: nowrap; }
    .card-desc { margin: 0; font-size: 13px; color: var(--muted); line-height: 1.48; }
    .card-submeta { font-family: var(--font-mono); font-size: 11.5px; color: var(--faint); }

    .card-actions {
      margin-top: auto; padding-top: 10px; border-top: 1px solid var(--border);
      display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
    }

    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      border-radius: 6px; padding: 6px 10px; font-size: 12.5px; font-weight: 600;
      cursor: pointer; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text);
      line-height: 1.2;
    }
    .btn:hover { background: var(--surface-2); }
    .btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); border-color: var(--accent-hover); }
    .btn-quiet { padding: 5px 9px; font-size: 12px; color: var(--muted); background: var(--surface-2); }

    .prompt-menu { position: relative; margin-left: auto; }
    .prompt-menu summary {
      list-style: none; cursor: pointer; user-select: none;
      display: inline-flex; align-items: center; gap: 4px;
      border-radius: 6px; padding: 5px 9px; font-size: 12px; font-weight: 600;
      border: 1px solid var(--border-strong); background: var(--surface-2); color: var(--muted);
    }
    .prompt-menu summary::-webkit-details-marker { display: none; }
    .prompt-menu summary:hover { color: var(--text); }
    .prompt-popover {
      position: absolute; right: 0; bottom: calc(100% + 6px); z-index: 25;
      min-width: 190px; background: var(--surface); border: 1px solid var(--border-strong);
      border-radius: 8px; padding: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
      display: grid; gap: 2px;
    }
    .prompt-item {
      width: 100%; text-align: left; border: 0; background: transparent; color: var(--text);
      padding: 7px 9px; border-radius: 5px; font-size: 12.5px; font-weight: 500; cursor: pointer;
    }
    .prompt-item:hover { background: var(--surface-2); }

    .toolbar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
    }
    .pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .pill-btn {
      border: 1px solid var(--border); background: var(--surface); color: var(--muted);
      border-radius: 6px; padding: 5px 10px; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .pill-btn.active { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-border); }
    .input {
      background: var(--surface); color: var(--text); border: 1px solid var(--border-strong);
      border-radius: 6px; padding: 7px 11px; font-size: 13px; min-width: 220px; width: 280px;
    }

    .anatomy {
      background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
      padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px;
    }
    .anatomy > div { min-width: 0; }
    .anatomy h3 { margin: 0 0 8px; font-size: 14px; font-weight: 700; }
    .anatomy pre {
      margin: 0; background: var(--surface-2); border: 1px solid var(--border);
      border-radius: 7px; padding: 12px; overflow-x: auto; font-size: 12px; line-height: 1.5;
    }
    .footer-links {
      display: flex; flex-wrap: wrap; gap: 16px; padding-top: 12px;
      border-top: 1px solid var(--border); font-size: 13px; color: var(--muted);
    }
    .footer-links a:hover { color: var(--text); text-decoration: underline; }

    .modal-backdrop {
      position: fixed; inset: 0; z-index: 60; background: rgba(15, 23, 42, 0.7);
      display: none; align-items: center; justify-content: center; padding: 18px;
    }
    .modal-backdrop.open { display: flex; }
    .modal-shell {
      width: min(1320px, 96vw); height: min(860px, 92vh);
      background: var(--surface); border: 1px solid var(--border-strong);
      border-radius: 10px; overflow: hidden; display: flex; flex-direction: column;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.35);
    }
    .modal-bar {
      padding: 10px 14px; border-bottom: 1px solid var(--border); background: var(--surface);
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    }
    .modal-title { font-weight: 700; font-size: 14px; display: flex; align-items: center; gap: 8px; }
    .modal-iframe { width: 100%; flex: 1; border: 0; background: #fff; }

    .toast {
      position: fixed; bottom: 20px; right: 20px; z-index: 80;
      background: #111827; color: #f9fafb; padding: 8px 13px; border-radius: 7px;
      font-size: 12.5px; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity 150ms ease;
    }
    .toast.show { opacity: 1; }

    @media (max-width: 960px) {
      .featured-grid, .catalog-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .anatomy { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .topbar { position: static; }
      .topbar-inner { flex-wrap: wrap; gap: 8px; }
      .section { scroll-margin-top: 12px; }
      .mechanism-strip, .featured-grid, .catalog-grid { grid-template-columns: minmax(0, 1fr); }
      .input { width: 100%; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="wordmark">
        <span>Agent Slates</span>
        <span class="wordmark-tag" id="hdr-count">Spec v1.0</span>
      </div>
      <nav class="nav-links">
        <a class="nav-link" href="#featured">Featured</a>
        <a class="nav-link" href="#catalog">All Slates</a>
        <a class="nav-link" href="#how-it-works">How it works</a>
        <a class="nav-link" href="${docLinks.specUrl}">SPEC.md</a>
        ${githubHeaderBtn}
        <button class="btn btn-quiet" id="btn-theme" type="button">Theme</button>
      </nav>
    </div>
  </header>

  <main class="container">
    <section class="hero">
      <h1>Offline single-file HTML tools that coding agents install and maintain.</h1>
      <p class="hero-sub">
        Drop one <code>.html</code> file into a repository and tell Claude Code, Codex, or Cursor to install it. The app runs over <code>file://</code> under <code>connect-src 'none'</code>, reads a plain <code>.js</code> data file without CORS, and compiles your selections back into a prompt.
      </p>
      <div class="hero-cta">
        <a class="btn btn-primary" href="#featured">Browse live demos ↓</a>
        <a class="btn" href="${starterHref}" download="starter-slate.html">Download starter-slate.html</a>
        <a class="btn" href="${docLinks.specUrl}">Read SPEC.md</a>
      </div>

      <div class="mechanism-strip">
        <div class="mech-cell">
          <div class="mech-file">adr-atlas.html</div>
          <div class="mech-desc">Read-only viewer + embedded <code>#llm-install-instructions</code> manual.</div>
        </div>
        <div class="mech-cell">
          <div class="mech-file">adr-atlas.js</div>
          <div class="mech-desc">Pretty-printed JSON inside <code>window.__AGENT_SLATES__</code> for CORS-free <code>file://</code> reloads.</div>
        </div>
        <div class="mech-cell">
          <div class="mech-file">AGENTS.md</div>
          <div class="mech-desc">2-line <code>on-demand</code> pointer so agent sessions load schemas only when asked.</div>
        </div>
      </div>
    </section>

    <section class="section" id="featured">
      <div class="section-head">
        <h2>Start Here — 6 Representative Slates</h2>
        <p class="section-note">Click any preview to run its built-in Demo Mode inside the browser.</p>
      </div>
      <div class="featured-grid" id="featured-grid"></div>
    </section>

    <section class="section" id="catalog">
      <div class="section-head">
        <h2 id="catalog-heading">All Slates</h2>
        <p class="section-note">Zero backend, strict offline CSP, works in coding agents and ChatGPT/Claude Desktop.</p>
      </div>
      <div class="toolbar">
        <div class="pills" id="cat-pills"></div>
        <input class="input" id="search-input" type="search" placeholder="Filter by name, library, or tag…" />
      </div>
      <div class="catalog-grid" id="slate-grid"></div>
    </section>

    <section class="section" id="how-it-works">
      <div class="section-head">
        <h2>Under the Hood</h2>
        <p class="section-note">Why 2 files instead of localhost, and why vendored libs stay editable by LLMs.</p>
      </div>
      <div class="anatomy">
        <div>
          <h3>Why .js instead of fetch() on data.json</h3>
          <pre>&lt;!-- &lt;id&gt;.js loads cleanly over file:// with zero server --&gt;
(window.__AGENT_SLATES__ ||= {})["adr-atlas"] = {
  "schemaVersion": "1.0",
  "project": { "name": "Core Platform", "updatedBy": "codex" },
  "adrs": [ ... ]
};

&lt;!-- Strict CSP embedded in every slate head --&gt;
connect-src 'none'; form-action 'none'; object-src 'none';</pre>
        </div>
        <div>
          <h3>Authoring, Validation &amp; Wait-Time CLI</h3>
          <pre># Validate all standalone slates + vendor SHA-256 hashes
node scripts/validate-slate.mjs starter-slate.html slates/*.html

# Scaffold, add an npm/local vendor lib, and pack cleanly
node scripts/pack-slate.mjs --init src/my-slate --id my-slate
node scripts/pack-slate.mjs src/my-slate --out slates/my-slate.html

# Seed quiz or puzzle data before a &gt;2m agent run
node skills/wait-time-slates/scripts/seed-wait-slate.mjs --help

# Run 7 cross-harness compatibility suites
node scripts/test-harness-compat.mjs</pre>
        </div>
      </div>

      <div class="footer-links">
        <a href="${docLinks.specUrl}">SPEC.md</a>
        <a href="${docLinks.vendorUrl}">docs/VENDORING.md</a>
        <a href="${docLinks.compatUrl}">docs/HARNESS-COMPATIBILITY.md</a>
        <a href="${docLinks.planUrl}">PLAN.md</a>
        ${docLinks.repoUrl ? `<a href="${docLinks.repoUrl}" target="_blank" rel="noopener">GitHub Repository</a>` : ""}
      </div>
    </section>
  </main>

  <div class="modal-backdrop" id="preview-modal" role="dialog" aria-modal="true" aria-labelledby="modal-slate-title">
    <div class="modal-shell">
      <div class="modal-bar">
        <div class="modal-title">
          <span id="modal-slate-title">Preview</span>
          <span class="card-meta" id="modal-slate-meta"></span>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <a class="btn btn-quiet" id="modal-newtab" href="#" target="_blank" rel="noopener">Open in new tab ↗</a>
          <a class="btn btn-quiet" id="modal-download" href="#" download>Download .html</a>
          <button class="btn btn-quiet" id="modal-copy-install" type="button">Copy install prompt</button>
          <button class="btn btn-primary" id="modal-close" type="button">Close (Esc)</button>
        </div>
      </div>
      <iframe class="modal-iframe" id="modal-iframe" title="Slate interactive demo preview"></iframe>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    window.__GALLERY_SLATES__ = ${embeddedJson};
  </script>
  <script>
    (function () {
      const DATA = window.__GALLERY_SLATES__;
      const SLATES = DATA.slates || [];
      const CATEGORIES = ["All", "Engineering", "Interactive & Wait-Time", "Personal & Everyday", "Vendored Libs", "Starter"];
      const state = { category: "All", q: "" };

      function esc(v) {
        return String(v == null ? "" : v)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function toast(msg) {
        const el = document.getElementById("toast");
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(toast._t);
        toast._t = setTimeout(() => el.classList.remove("show"), 2200);
      }

      async function copyText(text, msg) {
        try {
          await navigator.clipboard.writeText(text);
          toast(msg);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          toast(msg);
        }
      }

      document.getElementById("hdr-count").textContent = "Spec v1.0 · " + SLATES.length + " slates";
      document.getElementById("catalog-heading").textContent = "All Slates (" + SLATES.length + ")";

      function renderPreviewBlock(s, includeHint) {
        if (s.preview) {
          return '<button type="button" class="preview-frame" data-open-preview="' + esc(s.id) + '" aria-label="Open interactive demo for ' + esc(s.name) + '">' +
            '<img src="' + esc(s.preview) + '" alt="' + esc(s.name) + ' preview" loading="lazy" />' +
          '</button>';
        }
        return '<div class="preview-frame" data-open-preview="' + esc(s.id) + '" title="Open interactive demo for ' + esc(s.name) + '">' +
          '<div class="preview-fallback">' +
            '<div class="preview-fallback-top"><span>' + esc(s.fileName) + '</span><span>' + esc(s.sizeKb) + ' KB</span></div>' +
            '<div class="preview-fallback-title">' + esc(s.name) + '</div>' +
            '<div class="preview-fallback-hint">' + (includeHint ? 'Click to launch live demo →' : esc(s.stackLabel)) + '</div>' +
          '</div>' +
        '</div>';
      }

      function renderCard(s, isFeatured) {
        const desc = isFeatured ? s.shortSummary : s.description;
        const previewHtml = (isFeatured || s.preview) ? renderPreviewBlock(s, isFeatured) : "";
        return '<article class="card">' +
          previewHtml +
          '<div class="card-body">' +
            '<div class="card-top">' +
              '<h3 class="card-title">' + esc(s.name) + '</h3>' +
              '<span class="card-meta">' + esc(s.sizeKb) + ' KB</span>' +
            '</div>' +
            '<p class="card-desc">' + esc(desc) + '</p>' +
            '<div class="card-submeta">' + esc(s.fileName) + ' · v' + esc(s.version) + ' · ' + esc(s.stackLabel) + '</div>' +
            '<div class="card-actions">' +
              '<button type="button" class="btn btn-primary" data-open-preview="' + esc(s.id) + '">Live Demo</button>' +
              '<a class="btn" href="' + esc(s.href) + '" download="' + esc(s.fileName) + '">Download</a>' +
              '<details class="prompt-menu">' +
                '<summary>Prompts ▾</summary>' +
                '<div class="prompt-popover">' +
                  '<button type="button" class="prompt-item" data-copy-agent="' + esc(s.id) + '">Copy agent install prompt</button>' +
                  '<button type="button" class="prompt-item" data-copy-chat="' + esc(s.id) + '">Copy ChatGPT / Claude prompt</button>' +
                  '<button type="button" class="prompt-item" data-copy-remix="' + esc(s.id) + '">Copy direct-edit remix prompt</button>' +
                '</div>' +
              '</details>' +
            '</div>' +
          '</div>' +
        '</article>';
      }

      function renderFeatured() {
        const featured = SLATES
          .filter((s) => s.featured)
          .sort((a, b) => a.featuredOrder - b.featuredOrder);
        document.getElementById("featured-grid").innerHTML = featured.map((s) => renderCard(s, true)).join("");
      }

      function countForCategory(cat) {
        if (cat === "All") return SLATES.length;
        if (cat === "Vendored Libs") return SLATES.filter((s) => s.vendor && s.vendor.length > 0).length;
        return SLATES.filter((s) => s.category === cat).length;
      }

      function renderFilters() {
        document.getElementById("cat-pills").innerHTML = CATEGORIES.map((c) => {
          const active = state.category === c ? " active" : "";
          return '<button type="button" class="pill-btn' + active + '" data-cat="' + esc(c) + '">' + esc(c) + ' (' + countForCategory(c) + ')</button>';
        }).join("");
      }

      function renderCatalog() {
        const q = state.q.trim().toLowerCase();
        const filtered = SLATES.filter((s) => {
          if (state.category === "Vendored Libs") {
            if (!s.vendor || !s.vendor.length) return false;
          } else if (state.category !== "All" && s.category !== state.category) {
            return false;
          }
          if (!q) return true;
          const hay = [s.id, s.name, s.description, s.stackLabel, s.category]
            .concat(s.tags || [], s.promptActions || [])
            .join(" ")
            .toLowerCase();
          return hay.includes(q);
        });

        const host = document.getElementById("slate-grid");
        if (!filtered.length) {
          host.innerHTML = '<div class="card"><div class="card-body" style="color:var(--faint);">No slates matched that filter.</div></div>';
          return;
        }
        host.innerHTML = filtered.map((s) => renderCard(s, false)).join("");
      }

      function openPreviewModal(id) {
        const s = SLATES.find((x) => x.id === id);
        if (!s) return;
        const modal = document.getElementById("preview-modal");
        document.getElementById("modal-slate-title").textContent = s.name;
        document.getElementById("modal-slate-meta").textContent = s.fileName + " · " + s.sizeKb + " KB";
        document.getElementById("modal-newtab").href = s.href;
        const dl = document.getElementById("modal-download");
        dl.href = s.href;
        dl.setAttribute("download", s.fileName);
        document.getElementById("modal-copy-install").onclick = () => copyText(s.codingAgentPrompt, "Copied install prompt for " + s.id);
        document.getElementById("modal-iframe").src = s.href;
        modal.classList.add("open");
      }

      function closePreviewModal() {
        const modal = document.getElementById("preview-modal");
        modal.classList.remove("open");
        document.getElementById("modal-iframe").src = "about:blank";
      }

      document.getElementById("modal-close").onclick = closePreviewModal;
      document.getElementById("preview-modal").onclick = (e) => {
        if (e.target.id === "preview-modal") closePreviewModal();
      };
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closePreviewModal();
      });

      document.addEventListener("click", (e) => {
        document.querySelectorAll("details.prompt-menu[open]").forEach((d) => {
          if (!d.contains(e.target)) d.removeAttribute("open");
        });

        const openPrev = e.target.closest("[data-open-preview]");
        if (openPrev) {
          openPreviewModal(openPrev.getAttribute("data-open-preview"));
          return;
        }
        const cat = e.target.closest("[data-cat]");
        if (cat) {
          state.category = cat.getAttribute("data-cat");
          renderFilters();
          renderCatalog();
          return;
        }
        const copyAgent = e.target.closest("[data-copy-agent]");
        if (copyAgent) {
          const s = SLATES.find((x) => x.id === copyAgent.getAttribute("data-copy-agent"));
          if (s) copyText(s.codingAgentPrompt, "Copied coding agent install prompt for " + s.id);
          return;
        }
        const copyChat = e.target.closest("[data-copy-chat]");
        if (copyChat) {
          const s = SLATES.find((x) => x.id === copyChat.getAttribute("data-copy-chat"));
          if (s) copyText(s.chatAppPrompt, "Copied ChatGPT/Claude prompt for " + s.id);
          return;
        }
        const copyRemix = e.target.closest("[data-copy-remix]");
        if (copyRemix) {
          const s = SLATES.find((x) => x.id === copyRemix.getAttribute("data-copy-remix"));
          if (s) copyText(s.remixPrompt, "Copied remix prompt for " + s.id);
        }
      });

      document.getElementById("search-input").oninput = (e) => {
        state.q = e.target.value;
        renderCatalog();
      };

      document.getElementById("btn-theme").onclick = () => {
        const dark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem("agent-slates-gallery-theme", dark ? "dark" : "light"); } catch {}
      };

      try {
        if (localStorage.getItem("agent-slates-gallery-theme") === "dark") {
          document.documentElement.classList.add("dark");
        }
      } catch {}

      renderFeatured();
      renderFilters();
      renderCatalog();
    })();
  </script>${beacon}
</body>
</html>
`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const slates = collectSlates(opts);
  const docLinks = resolveDocLinks(opts);
  const docsDir = path.join(REPO_ROOT, "docs");
  fs.mkdirSync(docsDir, { recursive: true });

  const heroPreviewPath = path.join(docsDir, "previews", "hero-collage.png");
  const manifestIndex = {
    specVersion: "1.0",
    generatedAt: new Date().toISOString(),
    baseHref: opts.copySlates ? "./slates" : opts.baseHref,
    heroPreview: fs.existsSync(heroPreviewPath) ? "./previews/hero-collage.png" : null,
    count: slates.length,
    slates
  };

  const manifestPath = path.join(docsDir, "slates-manifest.json");
  const indexPath = path.join(docsDir, "index.html");
  fs.writeFileSync(manifestPath, JSON.stringify(manifestIndex, null, 2) + "\n", "utf8");
  const analyticsToken = opts.copySlates ? process.env.CF_WEB_ANALYTICS_TOKEN : "";
  fs.writeFileSync(indexPath, buildGalleryHtml(manifestIndex, docLinks, analyticsToken), "utf8");

  console.log(`GALLERY GENERATED: ${slates.length} slates -> docs/slates-manifest.json & docs/index.html`);
}

main();
