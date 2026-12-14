#!/usr/bin/env node
/**
 * capture-previews.mjs
 *
 * Captures 1280x800 PNG Demo Mode thumbnails for Agent Slates into docs/previews/<id>.png
 * and composes a 1600x1000 2x2 hero collage (docs/previews/hero-collage.png) from
 * adr-atlas, eval-scorecard, floorplan-studio, and orbit-arcade.
 *
 * Playwright opens representative demo views. With just system Chrome or
 * Chromium installed, captures each slate's default view instead.
 *
 * Usage:
 *   node scripts/capture-previews.mjs [--featured-only] [--slate <id>] [--missing-only] [--out docs/previews]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const FEATURED_IDS = [
  "adr-atlas",
  "api-contracts",
  "eval-scorecard",
  "codebase-quiz",
  "floorplan-studio",
  "orbit-arcade",
  "wait-puzzle"
];

const COLLAGE_SLATES = [
  { id: "adr-atlas", label: "adr-atlas.html · D3 Force Graph & ADRs" },
  { id: "eval-scorecard", label: "eval-scorecard.html · Chart.js Pareto & Diffs" },
  { id: "floorplan-studio", label: "floorplan-studio.html · Rough.js Floorplan Canvas" },
  { id: "orbit-arcade", label: "orbit-arcade.html · WebGL Shader & 2D Physics" }
];

// Use the same controls as a visitor to show the tools behind the overview tabs.
const DEMO_VIEWS = {
  "adr-atlas": ['[data-tab="map"]'],
  "api-contracts": ['[data-tab="consumers"]', '[data-cy-layout="concentric"]'],
  "eval-scorecard": ['[data-chart-mode="suite"]'],
  "orbit-arcade": ['#level-pills [data-select-level="4"]'],
  "qa-matrix": ['[data-tab="coverage"]'],
  "rollout-tracker": ['[data-tab="parity"]'],
  "status-tracker": ['[data-tab="tickets"]']
};

function usage() {
  console.log(`Usage:
  node scripts/capture-previews.mjs [options]

Options:
  --featured-only   Capture only Featured 6 + wait-puzzle + hero-collage.png
  --missing-only    Skip slates with a PNG or WebP preview already present
  --slate <id>      Capture a single slate by id (for example: adr-atlas)
  --out <dir>       Output directory (default: docs/previews)
  -h, --help        Show this help message`);
}

function parseArgs(argv) {
  const opts = {
    featuredOnly: false,
    missingOnly: false,
    slate: "",
    out: path.join(REPO_ROOT, "docs", "previews"),
    help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "--featured-only") opts.featuredOnly = true;
    else if (a === "--missing-only") opts.missingOnly = true;
    else if (a === "--slate") opts.slate = argv[++i] || "";
    else if (a === "--out") opts.out = path.resolve(process.cwd(), argv[++i] || "docs/previews");
    else throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

function collectTargets(opts) {
  const slatesDir = path.join(REPO_ROOT, "slates");
  const all = [];
  if (fs.existsSync(slatesDir)) {
    for (const file of fs.readdirSync(slatesDir).filter((f) => f.endsWith(".html")).sort()) {
      all.push({
        id: file.replace(/\.html$/, ""),
        htmlPath: path.join(slatesDir, file)
      });
    }
  }
  const starterPath = path.join(REPO_ROOT, "starter-slate.html");
  if (fs.existsSync(starterPath)) {
    all.push({ id: "starter-slate", htmlPath: starterPath });
  }

  if (opts.slate) {
    const found = all.filter((t) => t.id === opts.slate);
    if (!found.length) throw new Error(`Unknown slate id "${opts.slate}".`);
    return found;
  }
  if (opts.featuredOnly) {
    return all.filter((t) => FEATURED_IDS.includes(t.id));
  }
  return all;
}

function findChromiumBinary() {
  const names = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"];
  for (const name of names) {
    try {
      const resolved = execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (resolved) return resolved;
    } catch {}
  }
  const fallbackPaths = [
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/snap/bin/chromium"
  ];
  for (const p of fallbackPaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function tryLoadPlaywright() {
  for (const pkg of ["playwright", "playwright-core"]) {
    try {
      return await import(pkg);
    } catch {}
  }
  return null;
}

function captureWithChrome(chromeBin, targetUrl, outPng, width, height) {
  execFileSync(
    chromeBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      `--window-size=${width},${height}`,
      "--virtual-time-budget=2500",
      `--screenshot=${outPng}`,
      targetUrl
    ],
    { stdio: "pipe" }
  );
}

async function buildHeroCollage(outDir, takeShot) {
  const tiles = COLLAGE_SLATES.map((item) => ({
    ...item,
    pngPath: path.join(outDir, `${item.id}.png`)
  }));
  if (tiles.some((t) => !fs.existsSync(t.pngPath))) {
    return false;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-slates-collage-"));
  try {
    const cardsHtml = tiles
      .map(
        (t) => `
      <figure class="tile">
        <div class="shot"><img src="${pathToFileURL(t.pngPath).href}" alt="${t.id}" /></div>
        <figcaption>${t.label}</figcaption>
      </figure>`
      )
      .join("\n");

    const collageHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0; width: 1600px; height: 1000px; overflow: hidden;
    background: #f5f5f4; color: #111827;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  main {
    width: 100%; height: 100%; padding: 28px;
    display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 22px;
  }
  .tile {
    margin: 0; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px;
    overflow: hidden; display: flex; flex-direction: column;
    box-shadow: 0 2px 8px rgba(17, 24, 39, 0.06);
  }
  .shot { flex: 1; min-height: 0; overflow: hidden; background: #e5e7eb; }
  .shot img { width: 100%; height: 100%; object-fit: cover; object-position: top left; display: block; }
  figcaption {
    padding: 10px 14px; font-size: 13px; font-weight: 600; color: #374151;
    border-top: 1px solid #e5e7eb; background: #fafaf9;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
</style>
</head>
<body>
  <main>${cardsHtml}</main>
</body>
</html>`;

    const collageHtmlPath = path.join(tmpDir, "collage.html");
    fs.writeFileSync(collageHtmlPath, collageHtml, "utf8");
    const collageOut = path.join(outDir, "hero-collage.png");
    await takeShot(pathToFileURL(collageHtmlPath).href, collageOut, 1600, 1000);
    console.log(`CAPTURED ${path.relative(REPO_ROOT, collageOut)}`);
    return true;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    usage();
    process.exit(2);
  }

  if (opts.help) {
    usage();
    return;
  }

  const targets = collectTargets(opts).filter(({ id }) =>
    !opts.missingOnly || !["png", "webp"].some(ext => fs.existsSync(path.join(opts.out, `${id}.${ext}`)))
  );
  if (!targets.length) return;
  const chromeBin = findChromiumBinary();
  const pw = await tryLoadPlaywright();

  if (!chromeBin && !pw) {
    console.error(
      [
        "ERROR: No headless browser found to capture screenshots.",
        "Install Chromium or Playwright first, then re-run:",
        "  sudo apt install chromium        # Debian/Ubuntu",
        "  # or:",
        "  npm install --no-save playwright && npx playwright install chromium"
      ].join("\n")
    );
    process.exit(1);
  }

  fs.mkdirSync(opts.out, { recursive: true });

  // Render standalone copies so a developer's local .js sidecars never appear
  // in screenshots published to the gallery.
  const demoDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-slates-demo-"));
  let browser;
  try {
    if (pw) {
      browser = await pw.chromium.launch({ headless: true, executablePath: chromeBin || undefined });
    }
    const takeShot = async (url, outPng, width, height, id) => {
      if (!browser) {
        captureWithChrome(chromeBin, url, outPng, width, height);
        return;
      }
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(url, { waitUntil: "load" });
      if (DEMO_VIEWS[id]) {
        for (const selector of DEMO_VIEWS[id]) {
          await page.locator(selector).click({ timeout: 5000 });
        }
        await page.mouse.move(0, 0);
      }
      // Let the force graph, charts and canvas animations settle.
      if (id) await page.waitForTimeout(1400);
      await page.screenshot({ path: outPng, animations: "disabled" });
      await page.close();
    };

    for (const t of targets) {
      const outPng = path.join(opts.out, `${t.id}.png`);
      const demoPath = path.join(demoDir, path.basename(t.htmlPath));
      fs.copyFileSync(t.htmlPath, demoPath);
      await takeShot(pathToFileURL(demoPath).href, outPng, 1280, 800, t.id);
      console.log(`CAPTURED ${path.relative(REPO_ROOT, outPng)}`);
    }

    if (!opts.slate && !opts.missingOnly) {
      await buildHeroCollage(opts.out, takeShot);
    }
  } finally {
    fs.rmSync(demoDir, { recursive: true, force: true });
    if (browser) await browser.close().catch(() => {});
  }
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
});
