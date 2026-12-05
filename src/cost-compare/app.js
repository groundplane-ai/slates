    (function () {
      const MANIFEST = JSON.parse(document.getElementById("agent-slate-manifest").textContent);
      const SLATE_ID = MANIFEST.id;
      const DRAFT_KEY = `agent-slate-draft:${SLATE_ID}`;
      const TOUR_KEY = `agent-slate-tour-seen:${SLATE_ID}`;
      const VALID_TABS = ["overview", "breakdown", "scenarios", "schema"];

      const DEMO_DATA = {
        schemaVersion: "1.0",
        project: {
          name: "Cloud Compute TCO",
          subtitle: "Managed Cloud APIs vs Elastic Self-Hosted vs Static Reserved",
          ownerName: "Finance & Infra",
          workspaceRoot: "/workspace/cloud-tco",
          updatedAt: "2026-12-01T10:00:00Z",
          updatedBy: "claude",
          ui: {
            accentColor: "#0875c7",
            sidebarColor: "#0f172a",
            surfaceTint: "cool",
            defaultMode: "light",
            density: "comfortable",
            title: "Cost Comparison",
            badgeText: "CC",
            faviconColor: "#0875c7",
            browserTabTitle: "Cloud Compute TCO · Cost Comparison Studio"
          }
        },
        model: {
          currency: "USD",
          unitLabel: "1M requests",
          horizonMonths: 12,
          monthlyGrowthPct: 5,
          usageScalePct: 100,
          baselineOptionId: "managed-cloud",
          recommendedOptionId: "elastic-cluster"
        },
        options: [
          {
            id: "managed-cloud",
            name: "Managed Cloud (On-Demand)",
            tagline: "Pure per-unit usage pricing with zero upfront setup",
            color: "#64748b",
            upfrontUsd: 0,
            monthlyFixedUsd: 0,
            monthlyVariableUsd: 18500,
            monthlyUnits: 150000,
            unitCostUsd: 0.123,
            breakdown: [
              { category: "Compute & usage", monthlyUsd: 14800, note: "Metered per-unit API rate" },
              { category: "Burst & retries", monthlyUsd: 2400, note: "Peak rate-limit retry overhead" },
              { category: "Control & ops", monthlyUsd: 1300, note: "Egress & gateway add-ons" }
            ],
            pros: ["Zero infrastructure management", "No upfront commitment"],
            cons: ["Highest marginal unit cost", "Bill scales 1:1 with volume"]
          },
          {
            id: "elastic-cluster",
            name: "Elastic Self-Hosted Cluster",
            tagline: "Flat-rate baseline nodes + autoscaled burst + overflow",
            color: "#0875c7",
            upfrontUsd: 1500,
            monthlyFixedUsd: 900,
            monthlyVariableUsd: 5200,
            monthlyUnits: 150000,
            unitCostUsd: 0.041,
            breakdown: [
              { category: "Compute & usage", monthlyUsd: 4300, note: "Baseline + autoscaled nodes" },
              { category: "Burst & retries", monthlyUsd: 900, note: "Overflow fallback (~3%)" },
              { category: "Control & ops", monthlyUsd: 900, note: "Control plane hosting & monitoring" }
            ],
            pros: ["67% lower blended unit cost", "Scales down overnight and weekends"],
            cons: ["Requires initial rollout configuration"]
          },
          {
            id: "static-reserved",
            name: "Static 24/7 Reserved Fleet",
            tagline: "Peak-sized fixed cluster without dynamic scale-down",
            color: "#d97706",
            upfrontUsd: 3500,
            monthlyFixedUsd: 10400,
            monthlyVariableUsd: 400,
            monthlyUnits: 150000,
            unitCostUsd: 0.072,
            breakdown: [
              { category: "Compute & usage", monthlyUsd: 9200, note: "24/7 peak-provisioned capacity" },
              { category: "Burst & retries", monthlyUsd: 400, note: "Rare peak overflow" },
              { category: "Control & ops", monthlyUsd: 1200, note: "Idle off-peak overhead" }
            ],
            pros: ["Predictable flat monthly bill"],
            cons: ["Pays full rate during overnight troughs", "Higher upfront setup cost"]
          }
        ],
        scenarios: [
          { id: "SCEN-STEADY", name: "Steady State (1x, 0% growth)", usageScalePct: 100, monthlyGrowthPct: 0, horizonMonths: 12, note: "Flat volume across 12 months." },
          { id: "SCEN-GROWTH", name: "Growth Plan (1x, 5%/mo)", usageScalePct: 100, monthlyGrowthPct: 5, horizonMonths: 12, note: "Baseline forecast with 5% monthly demand compounding." },
          { id: "SCEN-DOUBLE", name: "2x Scale-Up (2x, 3%/mo)", usageScalePct: 200, monthlyGrowthPct: 3, horizonMonths: 24, note: "Doubled demand over a 24-month window." }
        ],
        assumptions: [
          { id: "ASM-01", topic: "Baseline monthly volume", value: "150,000 units/mo", source: "Billing export", confidence: "measured" },
          { id: "ASM-02", topic: "Managed Cloud blended rate", value: "$0.123 / 1M reqs", source: "Published pricing", confidence: "quoted" },
          { id: "ASM-03", topic: "Elastic cluster utilization", value: "97% self-hosted / 3% overflow", source: "Simulated diurnal curve", confidence: "modeled" }
        ]
      };

      const UI_PRESETS = [
        { name: "Ocean Slate", accentColor: "#0875c7", sidebarColor: "#0f172a", surfaceTint: "cool", defaultMode: "light" },
        { name: "Emerald Finance", accentColor: "#059669", sidebarColor: "#0d1f18", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Indigo Desk", accentColor: "#4f46e5", sidebarColor: "#14182c", surfaceTint: "cool", defaultMode: "light" },
        { name: "Midnight Obsidian", accentColor: "#38bdf8", sidebarColor: "#090d16", surfaceTint: "obsidian", defaultMode: "dark" }
      ];

      const state = {
        data: null,
        isDemo: false,
        hasDraft: false,
        fileHandle: null,
        dirty: false,
        tab: "overview",
        selected: new Set(),
        studioOpen: false,
        promptMode: "stress-test",
        includeAssumptions: true,
        extraNote: "",
        parsedPaste: null,
        density: "comfortable",
        _densityTouched: false,
        tourOpen: false,
        tourIdx: 0
      };

      const $ = (id) => document.getElementById(id);
      const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
      let toastTimer = null;
      function toast(msg) {
        const el = $("toast");
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
      }
      function copyText(text, label) {
        const fallback = () => {
          const t = document.createElement("textarea");
          t.value = text;
          t.style.cssText = "position:fixed;left:-9999px;";
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => toast(label || "Copied"), () => { fallback(); toast(label || "Copied"); });
        } else {
          fallback();
          toast(label || "Copied");
        }
      }

      function stripEnvelope(raw) {
        return String(raw || "")
          .trim()
          .replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/, "")
          .replace(/;\s*$/, "");
      }
      function extractJsonFromReply(rawText) {
        const src = String(rawText || "").trim();
        if (!src) return null;
        const blocks = [...src.matchAll(/```(?:json|js|javascript)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
        for (const c of blocks.concat([src])) {
          try { const p = JSON.parse(stripEnvelope(c)); if (p && typeof p === "object" && !Array.isArray(p)) return p; } catch {}
        }
        const f = src.indexOf("{"), l = src.lastIndexOf("}");
        if (f >= 0 && l > f) { try { const p = JSON.parse(src.slice(f, l + 1)); if (p && typeof p === "object" && !Array.isArray(p)) return p; } catch {} }
        return null;
      }
      function mergeById(existingArr, patchArr) {
        const list = (existingArr || []).map((x) => Object.assign({}, x));
        const idxById = new Map(list.map((x, i) => [x.id, i]));
        let added = 0, updated = 0;
        for (const inc of patchArr || []) {
          if (!inc || typeof inc !== "object") continue;
          if (inc.id && idxById.has(inc.id)) { const idx = idxById.get(inc.id); list[idx] = Object.assign({}, list[idx], inc); updated++; }
          else { list.push(inc); if (inc.id) idxById.set(inc.id, list.length - 1); added++; }
        }
        return { list, added, updated };
      }
      function mergeIncomingPatch(currentData, incoming) {
        const cur = JSON.parse(JSON.stringify(currentData || {}));
        const isFull = Boolean(incoming.schemaVersion || (incoming.project && Array.isArray(incoming.options)));
        let added = 0, updated = 0;
        if (isFull) {
          const prevUi = (cur.project && cur.project.ui) || {};
          const next = JSON.parse(JSON.stringify(incoming));
          next.project = next.project || {};
          if (!next.project.ui && Object.keys(prevUi).length) next.project.ui = prevUi;
          next.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
          return { nextData: next, summary: `Full replacement (${(next.options || []).length} options)` };
        }
        if (incoming.project) { const prevUi = (cur.project && cur.project.ui) || {}; cur.project = Object.assign({}, cur.project || {}, incoming.project); if (!incoming.project.ui && Object.keys(prevUi).length) cur.project.ui = prevUi; }
        if (incoming.model && typeof incoming.model === "object") cur.model = Object.assign({}, cur.model || {}, incoming.model);
        for (const key of ["options", "scenarios", "assumptions"]) {
          if (Array.isArray(incoming[key])) { const res = mergeById(cur[key], incoming[key]); cur[key] = res.list; added += res.added; updated += res.updated; }
        }
        cur.project = cur.project || {};
        cur.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
        return { nextData: cur, summary: `+${added} added, ${updated} updated` };
      }

      function saveBrowserDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), data: state.data })); state.hasDraft = true; $("draft-pill").style.display = "inline-flex"; } catch {} }
      function clearBrowserDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch {} state.hasDraft = false; $("draft-pill").style.display = "none"; }
      function serializeSlateJs(data) { return `(window.__AGENT_SLATES__ ||= {})[${JSON.stringify(SLATE_ID)}] = ${JSON.stringify(data, null, 2)};\n`; }
      function markDirty(on) { state.dirty = !!on; $("dirty-dot").classList.toggle("on", state.dirty); if (on) saveBrowserDraft(); }

      async function saveSlateJs() {
        state.data.project = state.data.project || {};
        state.data.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
        const content = serializeSlateJs(state.data);
        const fileName = `${SLATE_ID}.js`;
        if (state.fileHandle && state.fileHandle.createWritable) {
          try { const w = await state.fileHandle.createWritable(); await w.write(content); await w.close(); markDirty(false); clearBrowserDraft(); toast(`Saved directly to ${state.fileHandle.name || fileName}`); return; }
          catch (err) { if (err && err.name === "AbortError") return; }
        }
        if (typeof window.showSaveFilePicker === "function") {
          try { const h = await window.showSaveFilePicker({ suggestedName: fileName, types: [{ description: "Agent Slate Data (.js)", accept: { "application/javascript": [".js"] } }] }); const w = await h.createWritable(); await w.write(content); await w.close(); state.fileHandle = h; markDirty(false); clearBrowserDraft(); toast(`Saved directly to ${h.name || fileName}`); return; }
          catch (err) { if (err && err.name === "AbortError") return; }
        }
        const blob = new Blob([content], { type: "application/javascript" });
        const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = fileName; a.click(); URL.revokeObjectURL(url);
        markDirty(false); toast(`Downloaded ${fileName}`);
      }

      async function openSlateFile() {
        if (typeof window.showOpenFilePicker === "function") {
          try { const [h] = await window.showOpenFilePicker({ types: [{ description: "Slate Data (.js / .json)", accept: { "application/javascript": [".js"], "application/json": [".json"] } }], multiple: false }); const f = await h.getFile(); loadFileText(await f.text(), f.name, /\.js$/i.test(f.name) ? h : null); return; }
          catch (err) { if (err && err.name === "AbortError") return; }
        }
        $("file-import").click();
      }
      function loadFileText(text, fileName, handle) {
        try { state.data = JSON.parse(stripEnvelope(text)); state.isDemo = false; state.fileHandle = handle || null; markDirty(false); clearBrowserDraft(); renderAll(); toast(handle ? `Connected ${fileName}` : `Loaded ${fileName}`); }
        catch (err) { toast("Invalid file: " + err.message); }
      }
      function loadInitialData() {
        const live = (window.__AGENT_SLATES__ || {})[SLATE_ID];
        let draft = null;
        try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch {}
        if (live && typeof live === "object") {
          const diskTime = Date.parse((live.project && live.project.updatedAt) || 0) || 0;
          if (draft && draft.data && draft.savedAt > diskTime) { state.data = draft.data; state.isDemo = false; state.hasDraft = true; }
          else { state.data = live; state.isDemo = false; if (draft) clearBrowserDraft(); }
        } else if (draft && draft.data) { state.data = draft.data; state.isDemo = true; state.hasDraft = true; }
        else { state.data = JSON.parse(JSON.stringify(DEMO_DATA)); state.isDemo = true; state.hasDraft = false; }
        $("draft-pill").style.display = state.hasDraft ? "inline-flex" : "none";
      }

      function hexToRgb(hex) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || "").trim()); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null; }
      function hexLuminance(hex) { const rgb = hexToRgb(hex); if (!rgb) return null; const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
      function updateFavicon(text, bg) {
        const label = (text || "CC").slice(0, 3).toUpperCase(); const fs = label.length === 1 ? 34 : label.length === 2 ? 26 : 20;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg || "#0875c7"}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="${fs}">${esc(label)}</text></svg>`;
        let link = document.querySelector("link[rel='icon']"); if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
        link.href = "data:image/svg+xml," + encodeURIComponent(svg);
      }
      function mergedUi() { const wsUi = (window.__AGENT_SLATES__ && window.__AGENT_SLATES__.workspace && window.__AGENT_SLATES__.workspace.ui) || {}; const proj = (state.data && state.data.project) || {}; return Object.assign({}, wsUi, proj.ui || {}); }
      function applyBranding(overrideMode) {
        const proj = (state.data && state.data.project) || {}; const ui = mergedUi(); const root = document.documentElement;
        let savedMode = null; try { savedMode = localStorage.getItem(`agent-slate-theme:${SLATE_ID}`); } catch {}
        const mode = overrideMode || savedMode || ui.defaultMode || "light";
        const isDark = mode === "dark" || (mode === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
        root.classList.toggle("dark", isDark);
        root.setAttribute("data-tint", ["neutral","warm","cool","obsidian"].includes(ui.surfaceTint) ? ui.surfaceTint : "cool");
        if (!state._densityTouched && (ui.density === "compact" || ui.density === "comfortable")) state.density = ui.density;
        const accent = ui.accentColor || ui.headerAccent || ""; const rgb = hexToRgb(accent);
        if (rgb) { root.style.setProperty("--accent", accent); root.style.setProperty("--accent-soft", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.16 : 0.1})`); root.style.setProperty("--accent-border", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.36 : 0.28})`); }
        else { root.style.removeProperty("--accent"); root.style.removeProperty("--accent-soft"); root.style.removeProperty("--accent-border"); }
        const sb = $("sidebar"); const sbColor = ui.sidebarColor !== undefined ? ui.sidebarColor : (ui.headerColor || "");
        sb.classList.remove("sb-custom-dark", "sb-custom-light");
        if (sbColor && hexToRgb(sbColor)) { sb.style.setProperty("--sb-bg", sbColor); const lum = hexLuminance(sbColor); sb.classList.add(lum !== null && lum > 0.48 ? "sb-custom-light" : "sb-custom-dark"); }
        else sb.style.removeProperty("--sb-bg");
        const badge = (ui.badgeText || "CC").slice(0, 3).toUpperCase();
        $("hdr-mark").textContent = badge;
        $("hdr-title").textContent = ui.title || proj.name || MANIFEST.name;
        $("hdr-ver").textContent = state.isDemo ? `demo · v${MANIFEST.version}` : `${MANIFEST.id} · v${MANIFEST.version}`;
        $("hdr-sub").textContent = `${proj.name ? proj.name + " · " : ""}${proj.subtitle || MANIFEST.description}`;
        $("hdr-mode-pill").innerHTML = state.isDemo ? '<span class="dot dot-amber"></span> Demo Preview' : '<span class="dot dot-green"></span> Live';
        document.title = ui.browserTabTitle || `${ui.title || proj.name || "Cost Comparison"} · Agent Slates`;
        updateFavicon(badge, ui.faviconColor || accent || "#0875c7");
      }

      function cssVar(name, fallback) {
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
      }
      function fmtMoney(val, digits) {
        const d = state.data || {};
        const cur = (d.model && d.model.currency) || "USD";
        const n = Number(val || 0);
        const abs = Math.abs(n);
        const frac = digits !== undefined ? digits : abs >= 1000 ? 0 : abs >= 10 ? 2 : 3;
        return new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: frac, minimumFractionDigits: frac === 3 ? 3 : 0 }).format(n);
      }
      function fmtCompactMoney(val) {
        const n = Number(val || 0);
        const abs = Math.abs(n);
        const sign = n < 0 ? "-" : "";
        if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
        if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(abs >= 100000 ? 0 : 1)}k`;
        return `${sign}$${Math.round(abs)}`;
      }

      let activeCharts = [];
      function destroyCharts() {
        for (const ch of activeCharts) { try { ch.destroy(); } catch {} }
        activeCharts = [];
      }

      function getModel() {
        const d = state.data || {};
        const m = d.model || (d.model = {});
        const opts = d.options || [];
        return {
          currency: m.currency || "USD",
          unitLabel: m.unitLabel || "unit",
          horizonMonths: Math.max(1, Math.min(60, Number(m.horizonMonths || 12))),
          monthlyGrowthPct: Number(m.monthlyGrowthPct ?? 0),
          usageScalePct: Math.max(10, Number(m.usageScalePct || 100)),
          baselineOptionId: opts.some((o) => o.id === m.baselineOptionId) ? m.baselineOptionId : (opts[0] ? opts[0].id : ""),
          recommendedOptionId: opts.some((o) => o.id === m.recommendedOptionId) ? m.recommendedOptionId : (opts[1] ? opts[1].id : (opts[0] ? opts[0].id : ""))
        };
      }

      function optionMonthSpend(opt, scaleFactor, monthIndex, growthRate) {
        const growthMult = Math.pow(1 + growthRate, Math.max(0, monthIndex - 1));
        const fixed = Number(opt.monthlyFixedUsd || 0);
        const variable = Number(opt.monthlyVariableUsd || 0) * scaleFactor * growthMult;
        const units = Number(opt.monthlyUnits || 0) * scaleFactor * growthMult;
        const total = fixed + variable;
        return { fixed, variable, total, units };
      }

      function computeEconomics() {
        const d = state.data || {};
        const opts = d.options || [];
        const model = getModel();
        const scale = model.usageScalePct / 100;
        const growth = model.monthlyGrowthPct / 100;
        const byId = new Map();

        const computed = opts.map((opt) => {
          const m1 = optionMonthSpend(opt, scale, 1, growth);
          let cumTotal = Number(opt.upfrontUsd || 0);
          const cumSeries = [];
          for (let month = 1; month <= model.horizonMonths; month++) {
            const ms = optionMonthSpend(opt, scale, month, growth);
            cumTotal += ms.total;
            cumSeries.push(Math.round(cumTotal));
          }
          const totalUnitsHorizon = Array.from({ length: model.horizonMonths }, (_, i) => optionMonthSpend(opt, scale, i + 1, growth).units).reduce((a, b) => a + b, 0);
          const effectiveUnitCost = m1.units > 0 ? m1.total / m1.units : Number(opt.unitCostUsd || 0);
          const breakdownScaled = (opt.breakdown || []).map((b) => {
            const fixedShare = Number(opt.monthlyFixedUsd || 0) + Number(opt.monthlyVariableUsd || 0);
            const rawUsd = Number(b.monthlyUsd || 0);
            const ratio = fixedShare > 0 ? (Number(opt.monthlyFixedUsd || 0) + Number(opt.monthlyVariableUsd || 0) * scale) / fixedShare : scale;
            return { category: b.category, monthlyUsd: rawUsd * ratio, rawUsd, note: b.note || "" };
          });
          const res = {
            opt,
            month1Total: m1.total,
            month1Fixed: m1.fixed,
            month1Variable: m1.variable,
            month1Units: m1.units,
            effectiveUnitCost,
            horizonTotal: cumTotal,
            totalUnitsHorizon,
            cumSeries,
            breakdownScaled
          };
          byId.set(opt.id, res);
          return res;
        });

        const baseline = byId.get(model.baselineOptionId) || computed[0];
        const recommended = byId.get(model.recommendedOptionId) || computed[1] || computed[0];
        let monthlySavings = 0, monthlySavingsPct = 0, horizonSavings = 0, paybackMonths = null;

        if (baseline && recommended) {
          monthlySavings = baseline.month1Total - recommended.month1Total;
          monthlySavingsPct = baseline.month1Total > 0 ? (monthlySavings / baseline.month1Total) * 100 : 0;
          horizonSavings = baseline.horizonTotal - recommended.horizonTotal;
          const upfrontDiff = Number(recommended.opt.upfrontUsd || 0) - Number(baseline.opt.upfrontUsd || 0);
          if (upfrontDiff <= 0 && monthlySavings >= 0) {
            paybackMonths = 0;
          } else if (monthlySavings > 0) {
            let bal = upfrontDiff;
            for (let m = 1; m <= 60; m++) {
              const bM = optionMonthSpend(baseline.opt, scale, m, growth).total;
              const rM = optionMonthSpend(recommended.opt, scale, m, growth).total;
              bal -= (bM - rM);
              if (bal <= 0) { paybackMonths = m; break; }
            }
          }
        }
        return { model, computed, byId, baseline, recommended, monthlySavings, monthlySavingsPct, horizonSavings, paybackMonths };
      }

      function renderCharts() {
        destroyCharts();
        if (typeof window.Chart !== "function") return;
        const econ = computeEconomics();
        const muted = cssVar("--muted", "#4b5563");
        const border = cssVar("--border", "#e5e7eb");
        const text = cssVar("--text", "#111827");
        const fontMono = cssVar("--font-mono", "monospace");

        const trajCanvas = $("chart-trajectory");
        if (trajCanvas && econ.computed.length) {
          const labels = Array.from({ length: econ.model.horizonMonths }, (_, i) => `M${i + 1}`);
          const datasets = econ.computed.map((item, idx) => {
            const color = item.opt.color || ["#64748b", "#0875c7", "#d97706", "#059669"][idx % 4];
            const isRec = econ.recommended && item.opt.id === econ.recommended.opt.id;
            return {
              label: item.opt.name,
              data: item.cumSeries,
              borderColor: color,
              backgroundColor: color + "1a",
              borderWidth: isRec ? 3 : 2,
              borderDash: item.opt.id === econ.model.baselineOptionId ? [6, 4] : [],
              pointRadius: econ.model.horizonMonths <= 14 ? 3 : 0,
              pointHoverRadius: 5,
              tension: 0.25,
              fill: isRec
            };
          });
          activeCharts.push(new window.Chart(trajCanvas, {
            type: "line",
            data: { labels, datasets },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              interaction: { mode: "index", intersect: false },
              plugins: {
                legend: { position: "bottom", labels: { color: muted, boxWidth: 12, font: { size: 11 } } },
                tooltip: {
                  callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtMoney(ctx.parsed.y, 0)}` }
                }
              },
              scales: {
                x: { grid: { color: border + "66" }, ticks: { color: muted, font: { family: fontMono, size: 10.5 } } },
                y: {
                  beginAtZero: true,
                  grid: { color: border + "99" },
                  ticks: { color: muted, font: { family: fontMono, size: 10.5 }, callback: (v) => fmtCompactMoney(v) }
                }
              }
            }
          }));
        }

        const brkCanvas = $("chart-breakdown");
        if (brkCanvas && econ.computed.length) {
          const categories = [];
          for (const item of econ.computed) {
            for (const b of item.breakdownScaled) {
              if (!categories.includes(b.category)) categories.push(b.category);
            }
          }
          const palette = ["#0875c7", "#38bdf8", "#059669", "#d97706", "#8b5cf6", "#64748b"];
          const datasets = categories.map((cat, idx) => ({
            label: cat,
            data: econ.computed.map((item) => {
              const found = item.breakdownScaled.find((x) => x.category === cat);
              return found ? Math.round(found.monthlyUsd) : 0;
            }),
            backgroundColor: palette[idx % palette.length],
            borderRadius: 4,
            maxBarThickness: 56
          }));
          activeCharts.push(new window.Chart(brkCanvas, {
            type: "bar",
            data: {
              labels: econ.computed.map((x) => x.opt.name.replace(/\s*\([^)]*\)/, "")),
              datasets
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              plugins: {
                legend: { position: "bottom", labels: { color: muted, boxWidth: 11, font: { size: 11 } } },
                tooltip: {
                  callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtMoney(ctx.parsed.y, 0)}/mo` }
                }
              },
              scales: {
                x: { stacked: true, grid: { display: false }, ticks: { color: text, font: { size: 11, weight: "600" } } },
                y: {
                  stacked: true,
                  beginAtZero: true,
                  grid: { color: border + "99" },
                  ticks: { color: muted, font: { family: fontMono, size: 10.5 }, callback: (v) => fmtCompactMoney(v) }
                }
              }
            }
          }));
        }
      }

      function renderCounts() {
        const d = state.data || {};
        $("cnt-options").textContent = String((d.options || []).length);
        $("cnt-scenarios").textContent = String((d.scenarios || []).length);
        $("cnt-assumptions").textContent = String((d.assumptions || []).length);
      }

      function setTab(tab) {
        if (!VALID_TABS.includes(tab)) tab = "overview";
        state.tab = tab;
        document.querySelectorAll(".nav-btn[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
        renderMain();
      }

      function renderMain() {
        destroyCharts();
        const d = state.data;
        const host = $("main-host");
        const econ = computeEconomics();
        const opts = econ.computed;
        const baseName = econ.baseline ? econ.baseline.opt.name : "Baseline";
        const recName = econ.recommended ? econ.recommended.opt.name : "Candidate";

        if (state.tab === "overview") {
          $("view-title").textContent = "Overview";
          const savColor = econ.monthlySavings >= 0 ? "var(--green)" : "var(--red)";
          const paybackStr = econ.paybackMonths === null ? "No payback" : econ.paybackMonths === 0 ? "Immediate (Day 1)" : `${econ.paybackMonths} mo`;
          host.innerHTML = `
            <div class="metric-strip">
              <div class="metric-cell">
                <div class="metric-lbl">Monthly Savings (Month 1)</div>
                <div class="metric-val" style="color:${savColor};">${fmtMoney(econ.monthlySavings, 0)}/mo</div>
                <div class="metric-sub">${econ.monthlySavingsPct.toFixed(1)}% lower than ${esc(baseName)}</div>
              </div>
              <div class="metric-cell">
                <div class="metric-lbl">${econ.model.horizonMonths}-Month Cumulative Savings</div>
                <div class="metric-val" style="color:var(--accent);">${fmtMoney(econ.horizonSavings, 0)}</div>
                <div class="metric-sub">${esc(fmtMoney(econ.baseline ? econ.baseline.horizonTotal : 0, 0))} → ${esc(fmtMoney(econ.recommended ? econ.recommended.horizonTotal : 0, 0))}</div>
              </div>
              <div class="metric-cell">
                <div class="metric-lbl">Blended Cost / ${esc(econ.model.unitLabel)}</div>
                <div class="metric-val">${fmtMoney(econ.recommended ? econ.recommended.effectiveUnitCost : 0, 3)}</div>
                <div class="metric-sub">vs ${fmtMoney(econ.baseline ? econ.baseline.effectiveUnitCost : 0, 3)} on ${esc(baseName)}</div>
              </div>
              <div class="metric-cell">
                <div class="metric-lbl">Break-Even Payback</div>
                <div class="metric-val">${esc(paybackStr)}</div>
                <div class="metric-sub">${esc(recName)} vs ${esc(baseName)}</div>
              </div>
            </div>

            <div class="panel controls-bar">
              <div class="ctrl-item">
                <div class="ctrl-lbl"><span>Volume scale</span><output id="out-scale">${econ.model.usageScalePct}%</output></div>
                <input id="rng-scale" class="ctrl-range" type="range" min="50" max="250" step="10" value="${econ.model.usageScalePct}" />
              </div>
              <div class="ctrl-item">
                <div class="ctrl-lbl"><span>Horizon</span></div>
                <div class="seg-group" id="horizon-pills">
                  ${[6, 12, 24, 36].map((h) => `<button type="button" class="seg-tab ${econ.model.horizonMonths === h ? "active" : ""}" data-horizon="${h}">${h}m</button>`).join("")}
                </div>
              </div>
              <div class="ctrl-item">
                <div class="ctrl-lbl"><span>Growth / mo</span><output id="out-growth">${econ.model.monthlyGrowthPct}%</output></div>
                <input id="rng-growth" class="ctrl-range" type="range" min="0" max="15" step="1" value="${econ.model.monthlyGrowthPct}" />
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <select id="sel-baseline" class="select" aria-label="Baseline option">
                  ${opts.map((x) => `<option value="${esc(x.opt.id)}" ${x.opt.id === econ.model.baselineOptionId ? "selected" : ""}>Base: ${esc(x.opt.name)}</option>`).join("")}
                </select>
                <select id="sel-recommended" class="select" aria-label="Compare option">
                  ${opts.map((x) => `<option value="${esc(x.opt.id)}" ${x.opt.id === econ.model.recommendedOptionId ? "selected" : ""}>Vs: ${esc(x.opt.name)}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="charts-grid">
              <div class="panel panel-pad">
                <div class="chart-head">
                  <div>
                    <h2>Cumulative Spend Trajectory (${econ.model.horizonMonths} Months)</h2>
                    <p class="chart-sub">Upfront + monthly fixed &amp; variable costs compounded at ${econ.model.monthlyGrowthPct}%/mo.</p>
                  </div>
                </div>
                <div class="chart-canvas-wrap"><canvas id="chart-trajectory"></canvas></div>
              </div>
              <div class="panel panel-pad">
                <div class="chart-head">
                  <div>
                    <h2>Monthly Cost Breakdown (Month 1 · ${econ.model.usageScalePct}% Volume)</h2>
                    <p class="chart-sub">Stacked recurring cost drivers per option.</p>
                  </div>
                </div>
                <div class="chart-canvas-wrap"><canvas id="chart-breakdown"></canvas></div>
              </div>
            </div>

            <div class="grid-${Math.min(3, Math.max(1, opts.length))}">
              ${opts.map((item) => {
                const isRec = econ.recommended && item.opt.id === econ.recommended.opt.id;
                const diffVsBase = econ.baseline ? econ.baseline.month1Total - item.month1Total : 0;
                const pctVsBase = econ.baseline && econ.baseline.month1Total > 0 ? (diffVsBase / econ.baseline.month1Total) * 100 : 0;
                return `
                  <div class="panel panel-pad option-card ${isRec ? "is-rec" : ""}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <strong style="font-size:14px;">${esc(item.opt.name)}</strong>
                      <span class="pill ${isRec ? "pill-green" : ""}">${isRec ? "Best value" : item.opt.id === econ.model.baselineOptionId ? "Baseline" : `${pctVsBase >= 0 ? "-" : "+"}${Math.abs(pctVsBase).toFixed(0)}%`}</span>
                    </div>
                    <div style="font-size:12px;color:var(--muted);">${esc(item.opt.tagline)}</div>
                    <div style="display:flex;align-items:baseline;justify-content:space-between;padding-top:4px;border-top:1px solid var(--border);">
                      <strong style="font-size:18px;">${fmtMoney(item.month1Total, 0)}<span style="font-size:12px;font-weight:500;color:var(--faint);">/mo</span></strong>
                      <span class="pill pill-mono">${fmtMoney(item.effectiveUnitCost, 3)} / ${esc(econ.model.unitLabel)}</span>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          `;

          $("rng-scale").oninput = (e) => { d.model.usageScalePct = Number(e.target.value); markDirty(true); renderMain(); };
          $("rng-growth").oninput = (e) => { d.model.monthlyGrowthPct = Number(e.target.value); markDirty(true); renderMain(); };
          $("sel-baseline").onchange = (e) => { d.model.baselineOptionId = e.target.value; markDirty(true); renderMain(); };
          $("sel-recommended").onchange = (e) => { d.model.recommendedOptionId = e.target.value; markDirty(true); renderMain(); };
          $("horizon-pills").onclick = (e) => {
            const b = e.target.closest("[data-horizon]");
            if (!b) return;
            d.model.horizonMonths = Number(b.dataset.horizon);
            markDirty(true);
            renderMain();
          };
          renderCharts();
        } else if (state.tab === "breakdown") {
          $("view-title").textContent = "Cost Breakdown";
          const categories = [];
          opts.forEach((item) => item.breakdownScaled.forEach((b) => { if (!categories.includes(b.category)) categories.push(b.category); }));
          host.innerHTML = `
            <div class="panel" style="overflow-x:auto;margin-bottom:16px;">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Cost Component</th>
                    ${opts.map((x) => `<th class="num">${esc(x.opt.name)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Upfront / One-time</strong></td>
                    ${opts.map((x) => `<td class="num">${fmtMoney(x.opt.upfrontUsd || 0, 0)}</td>`).join("")}
                  </tr>
                  ${categories.map((cat) => `
                    <tr>
                      <td>${esc(cat)}</td>
                      ${opts.map((x) => {
                        const found = x.breakdownScaled.find((b) => b.category === cat);
                        return `<td class="num">${found ? fmtMoney(found.monthlyUsd, 0) + "/mo" : "—"}<div style="font-size:11px;color:var(--faint);font-family:var(--font-sans);white-space:normal;">${esc(found ? found.note : "")}</div></td>`;
                      }).join("")}
                    </tr>
                  `).join("")}
                  <tr>
                    <td><strong>Month 1 Recurring Total (${econ.model.usageScalePct}% scale)</strong></td>
                    ${opts.map((x) => `<td class="num"><strong>${fmtMoney(x.month1Total, 0)}/mo</strong></td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>Blended Rate / ${esc(econ.model.unitLabel)}</strong></td>
                    ${opts.map((x) => `<td class="num"><strong>${fmtMoney(x.effectiveUnitCost, 3)}</strong></td>`).join("")}
                  </tr>
                  <tr>
                    <td><strong>${econ.model.horizonMonths}-Month Cumulative Total</strong></td>
                    ${opts.map((x) => `<td class="num"><strong>${fmtMoney(x.horizonTotal, 0)}</strong></td>`).join("")}
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="grid-${Math.min(3, Math.max(1, opts.length))}">
              ${opts.map((item) => `
                <div class="panel panel-pad option-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;">
                      <input type="checkbox" class="chk opt-chk" data-id="${esc(item.opt.id)}" ${state.selected.has(item.opt.id) ? "checked" : ""} />
                      <strong>${esc(item.opt.name)}</strong>
                    </label>
                    <span class="pill pill-mono">${fmtMoney(item.month1Total, 0)}/mo</span>
                  </div>
                  <div style="font-size:12px;color:var(--muted);">${esc(item.opt.tagline)}</div>
                  <div>
                    <div class="insp-lbl">Advantages</div>
                    <ul class="option-list">${(item.opt.pros || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
                  </div>
                  <div>
                    <div class="insp-lbl">Trade-offs</div>
                    <ul class="option-list">${(item.opt.cons || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
                  </div>
                </div>
              `).join("")}
            </div>
          `;
        } else if (state.tab === "scenarios") {
          $("view-title").textContent = "Scenarios";
          const presets = d.scenarios || [];
          const scales = [50, 100, 150, 200, 300];
          host.innerHTML = `
            <div class="grid-2" style="margin-bottom:16px;">
              ${presets.map((s) => `
                <div class="panel panel-pad" style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                  <div>
                    <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                      <span class="pill pill-mono">${esc(s.id)}</span>
                      <strong>${esc(s.name)}</strong>
                    </div>
                    <div style="font-size:12.5px;color:var(--muted);margin-bottom:6px;">${esc(s.note)}</div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <span class="pill">${esc(s.usageScalePct)}% volume</span>
                      <span class="pill">${esc(s.monthlyGrowthPct)}%/mo growth</span>
                      <span class="pill">${esc(s.horizonMonths)}m horizon</span>
                    </div>
                  </div>
                  <button type="button" class="btn btn-accent btn-sm" data-apply-scenario="${esc(s.id)}">Apply →</button>
                </div>
              `).join("")}
            </div>

            <div class="panel" style="overflow-x:auto;">
              <div style="padding:13px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <strong style="font-size:14.5px;">Volume Sensitivity Matrix (Month 1 Monthly Spend)</strong>
                  <div style="font-size:12px;color:var(--muted);">How each choice scales from half load to 3x demand.</div>
                </div>
              </div>
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Demand Level</th>
                    ${opts.map((x) => `<th class="num">${esc(x.opt.name)}</th>`).join("")}
                    <th class="num">Savings (${esc(recName)} vs ${esc(baseName)})</th>
                  </tr>
                </thead>
                <tbody>
                  ${scales.map((sc) => {
                    const rowCosts = opts.map((x) => optionMonthSpend(x.opt, sc / 100, 1, 0).total);
                    const bIdx = opts.findIndex((x) => x.opt.id === econ.model.baselineOptionId);
                    const rIdx = opts.findIndex((x) => x.opt.id === econ.model.recommendedOptionId);
                    const sav = bIdx >= 0 && rIdx >= 0 ? rowCosts[bIdx] - rowCosts[rIdx] : 0;
                    const savPct = bIdx >= 0 && rowCosts[bIdx] > 0 ? (sav / rowCosts[bIdx]) * 100 : 0;
                    return `
                      <tr>
                        <td><strong>${(sc / 100).toFixed(1)}x (${sc}%)</strong></td>
                        ${rowCosts.map((c) => `<td class="num">${fmtMoney(c, 0)}/mo</td>`).join("")}
                        <td class="num" style="color:var(--green);"><strong>${fmtMoney(sav, 0)}/mo (${savPct.toFixed(1)}%)</strong></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          `;
        } else if (state.tab === "schema") {
          $("view-title").textContent = "Assumptions & Schema";
          const ui = mergedUi();
          const valCmd = `node -e 'const fs=require("fs"),r=fs.readFileSync("cost-compare.js","utf8"); JSON.parse(r.replace(/^\\s*\\(window\\.__AGENT_SLATES__\\s*\\|\\|=\\s*\\{\\}\\)\\[[^\\]]+\\]\\s*=\\s*/,"").replace(/;\\s*$/,"")); console.log("cost-compare.js valid");'`;
          host.innerHTML = `
            <div class="panel" style="overflow-x:auto;margin-bottom:14px;">
              <div style="padding:13px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">Recorded Financial Assumptions (${(d.assumptions || []).length})</h2>
                  <div style="font-size:12px;color:var(--muted);">Every cost figure traces back to measured telemetry, vendor quotes, or explicit model rules.</div>
                </div>
                <button class="btn btn-accent btn-sm" id="btn-assump-stress">✦ Stress-Test with Agent</button>
              </div>
              <table class="data-table">
                <thead><tr><th>ID</th><th>Topic</th><th>Value</th><th>Source</th><th>Confidence</th></tr></thead>
                <tbody>
                  ${(d.assumptions || []).map((a) => `
                    <tr>
                      <td><span class="pill pill-mono">${esc(a.id)}</span></td>
                      <td><strong>${esc(a.topic)}</strong></td>
                      <td><code>${esc(a.value)}</code></td>
                      <td style="color:var(--muted);">${esc(a.source)}</td>
                      <td><span class="pill ${a.confidence === "measured" ? "pill-green" : a.confidence === "quoted" ? "pill-accent" : "pill-amber"}">${esc(a.confidence)}</span></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>

            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">Theme &amp; Identity Customizer (<code>project.ui</code>)</h2>
                  <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted);">Customize colors, tint, default mode, and density per comparison workspace.</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-copy-ui-json">Copy project.ui JSON</button>
                  <button class="btn btn-accent btn-sm" id="btn-save-ui-js">💾 Save cost-compare.js</button>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;" id="ui-presets">
                ${UI_PRESETS.map((p, idx) => `<button class="btn btn-sm" data-ui-preset="${idx}">${esc(p.name)}</button>`).join("")}
              </div>
              <div class="customizer-grid" style="margin-bottom:12px;">
                <div><div class="insp-lbl">Title</div><input id="ui-title" class="input" style="width:100%;" value="${esc(ui.title || d.project.name || "")}" /></div>
                <div><div class="insp-lbl">Browser Tab</div><input id="ui-tab" class="input" style="width:100%;" value="${esc(ui.browserTabTitle || "")}" /></div>
                <div><div class="insp-lbl">Badge</div><input id="ui-badge" class="input" style="width:100%;" maxlength="3" value="${esc(ui.badgeText || "")}" /></div>
                <div><div class="insp-lbl">Surface Tint</div><select id="ui-tint" class="select" style="width:100%;">${["neutral","warm","cool","obsidian"].map((v) => `<option value="${v}" ${(ui.surfaceTint || "cool") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <div><div class="insp-lbl">Default Mode</div><select id="ui-mode" class="select" style="width:100%;">${["system","light","dark"].map((v) => `<option value="${v}" ${(ui.defaultMode || "light") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <div><div class="insp-lbl">Accent Color</div><input id="ui-accent" type="color" class="input" style="width:100%;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.accentColor || ui.headerAccent || "") ? (ui.accentColor || ui.headerAccent) : "#0875c7")}" /></div>
                <div><div class="insp-lbl">Sidebar Color</div><div style="display:flex;gap:5px;"><input id="ui-sidebar" type="color" class="input" style="flex:1;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.sidebarColor || ui.headerColor || "") ? (ui.sidebarColor || ui.headerColor) : "#0f172a")}" /><button class="btn btn-sm" id="btn-sb-neutral">Neutral</button></div></div>
              </div>
              <pre class="code-box" id="ui-json-preview"></pre>
            </div>

            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                <div><h2 style="margin:0;font-size:15.5px;">Manifest (Spec v${esc(MANIFEST.specVersion)})</h2><div style="font-size:12px;color:var(--muted);">Activation: <code>${esc(MANIFEST.activation)}</code></div></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm" id="btn-schema-remix">✨ Remix with AI</button>
                  <button class="btn btn-sm" id="btn-schema-install">Copy Install Prompt</button>
                </div>
              </div>
              <pre class="code-box">${esc(JSON.stringify(MANIFEST, null, 2))}</pre>
            </div>
            <div class="panel panel-pad"><h2 style="margin:0 0 6px;font-size:15.5px;">Validation One-Liner</h2><pre class="code-box">${esc(valCmd)}</pre></div>
          `;
          $("btn-assump-stress").onclick = () => { state.promptMode = "stress-test"; openStudio(true); };
          const syncUiPreview = () => { const p = state.data.project = state.data.project || {}; p.ui = p.ui || {}; $("ui-json-preview").textContent = JSON.stringify({ ui: p.ui }, null, 2); };
          syncUiPreview();
          const setUiKey = (key, val, overrideMode) => {
            state.data.project = state.data.project || {}; state.data.project.ui = state.data.project.ui || {};
            state.data.project.ui[key] = val;
            if (key === "accentColor") { state.data.project.ui.headerAccent = val; state.data.project.ui.faviconColor = val; }
            if (key === "sidebarColor") state.data.project.ui.headerColor = val;
            markDirty(true); applyBranding(overrideMode); syncUiPreview();
          };
          $("ui-title").oninput = (e) => setUiKey("title", e.target.value);
          $("ui-tab").oninput = (e) => setUiKey("browserTabTitle", e.target.value);
          $("ui-badge").oninput = (e) => setUiKey("badgeText", e.target.value);
          $("ui-tint").onchange = (e) => setUiKey("surfaceTint", e.target.value);
          $("ui-mode").onchange = (e) => setUiKey("defaultMode", e.target.value, e.target.value);
          $("ui-accent").oninput = (e) => setUiKey("accentColor", e.target.value);
          $("ui-sidebar").oninput = (e) => setUiKey("sidebarColor", e.target.value);
          $("btn-sb-neutral").onclick = () => setUiKey("sidebarColor", "");
          $("ui-presets").onclick = (e) => {
            const b = e.target.closest("[data-ui-preset]"); if (!b) return;
            const p = UI_PRESETS[Number(b.dataset.uiPreset)]; if (!p) return;
            const cur = (state.data.project = state.data.project || {}).ui = state.data.project.ui || {};
            Object.assign(cur, { accentColor: p.accentColor, headerAccent: p.accentColor, faviconColor: p.accentColor, sidebarColor: p.sidebarColor, headerColor: p.sidebarColor, surfaceTint: p.surfaceTint, defaultMode: p.defaultMode });
            markDirty(true); applyBranding(p.defaultMode); renderMain();
          };
          $("btn-copy-ui-json").onclick = () => copyText($("ui-json-preview").textContent, "project.ui JSON copied");
          $("btn-save-ui-js").onclick = saveSlateJs;
          $("btn-schema-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
          $("btn-schema-remix").onclick = () => copyText(buildRemixPrompt(), "Remix prompt copied");
        }
      }

      function buildInstallPrompt() {
        return `Read \`cost-compare.html\` (\`<script id="llm-install-instructions">\`) and follow \`## INSTALL\` completely for this workspace: gather real pricing/volume/unit costs, create \`cost-compare.js\`, patch \`AGENTS.md\`, validate JSON, and return a clickable \`file://\` link.`;
      }
      function buildRemixPrompt() {
        return [
          `Customize \`cost-compare.html\` directly (single-file Agent Slate, Spec v1.0).`,
          ``,
          `Rules:`,
          `1. Preserve the offline CSP (\`meta[http-equiv="Content-Security-Policy"]\`), \`#agent-slate-manifest\`, \`#llm-install-instructions\`, and the \`<!-- agent-slate:vendor:start -->\` zone (exposing \`window.Chart\`).`,
          `2. Keep UI/CSS/JS edits inside \`<!-- SLATE:BODY -->\`, \`/* SLATE:STYLE */\`, and \`/* SLATE:APP */\`, preserving the \`window.__AGENT_SLATES__["cost-compare"]\` contract.`,
          `3. If editing inside \`src/cost-compare/\`, re-pack with \`node scripts/pack-slate.mjs src/cost-compare --out slates/cost-compare.html\`.`,
          ``,
          `Here is what I want to change:`
        ].join("\n");
      }

      function getTargetOptionsForPrompt() {
        const opts = state.data.options || [];
        return state.selected.size ? opts.filter((o) => state.selected.has(o.id)) : opts;
      }

      function compilePrompt() {
        const d = state.data;
        const econ = computeEconomics();
        const chosen = getTargetOptionsForPrompt();
        const lines = [];

        if (state.promptMode === "chat-app") {
          lines.push(`# ${d.project.name || "Cost Comparison"} — ChatGPT / Claude Desktop`, "");
          lines.push("Stress-test the financial model below. I am viewing this slate in a browser without filesystem access.");
          lines.push("1. Check for missing cost categories (support, ops, egress, idle slack, peak surge).");
          lines.push("2. End with ONE fenced `json` code block containing updated `options`, `scenarios`, or `assumptions` (preserving `id`s) so I can click **Paste AI Reply**.");
          if (state.extraNote.trim()) lines.push("", "## Notes", state.extraNote.trim());
          lines.push("", "## Current Model JSON", "```json", JSON.stringify({ model: d.model, options: chosen, assumptions: d.assumptions }, null, 2), "```");
          return lines.join("\n");
        }

        if (state.promptMode === "stress-test") {
          lines.push(`# Stress-Test Financial Model — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Data file: \`cost-compare.js\``, "");
          lines.push("## Instructions");
          lines.push("1. Verify every unit cost and fixed/variable split against real invoices or billing exports in this workspace.");
          lines.push("2. Identify edge cases where the ranking flips (low volume, 3x spike, high growth, or peak failures).");
          lines.push("3. Update `scenarios[]` and `assumptions[]` in `cost-compare.js` if new evidence changes the model.");
        } else if (state.promptMode === "add-option") {
          lines.push(`# Add Comparison Option — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Instructions");
          lines.push("Add a new alternative option entry to `options[]` in `cost-compare.js` matching the existing breakdown categories, then validate JSON.");
        } else if (state.promptMode === "update-assumptions") {
          lines.push(`# Refresh Financial Assumptions — ${d.project.name}`, "", "## Instructions");
          lines.push("Re-query workspace billing/usage data and update `options[]` and `assumptions[]` in `cost-compare.js`, preserving existing `project.ui`.");
        } else {
          lines.push(`# Re-Check Cost Model — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Protocol");
          lines.push("Verify numbers, fix any drift in `cost-compare.js`, and run the validation one-liner before reporting back.");
        }

        if (state.extraNote.trim()) lines.push("", "## Owner Constraints", state.extraNote.trim());

        if (state.includeAssumptions) {
          lines.push("", "## Current Snapshot");
          lines.push(`- **Scale & Horizon:** ${econ.model.usageScalePct}% volume, ${econ.model.monthlyGrowthPct}%/mo growth over ${econ.model.horizonMonths} months`);
          lines.push(`- **Month 1 Savings:** ${fmtMoney(econ.monthlySavings, 0)}/mo (${econ.monthlySavingsPct.toFixed(1)}%)`);
          lines.push(`- **Horizon Savings:** ${fmtMoney(econ.horizonSavings, 0)}`);
          (d.assumptions || []).forEach((a) => lines.push(`- **${a.id} (${a.confidence}):** ${a.topic} = ${a.value} [${a.source}]`));
        }

        lines.push("", `## Options (${chosen.length})`);
        chosen.forEach((o) => {
          lines.push(`- **${o.name} (\`${o.id}\`):** upfront ${fmtMoney(o.upfrontUsd || 0, 0)}, fixed ${fmtMoney(o.monthlyFixedUsd || 0, 0)}/mo, variable ${fmtMoney(o.monthlyVariableUsd || 0, 0)}/mo, rate ${fmtMoney(o.unitCostUsd || 0, 3)}/${econ.model.unitLabel}`);
        });
        return lines.join("\n");
      }

      function syncPromptOutput() {
        const text = compilePrompt();
        const chosen = getTargetOptionsForPrompt();
        $("prompt-output").value = text;
        $("prompt-stats").textContent = `${state.selected.size ? state.selected.size + " selected" : chosen.length + " options"} · ${text.length.toLocaleString()} chars`;
      }

      function renderSelectionUI() {
        const ids = Array.from(state.selected);
        $("studio-count").textContent = ids.length ? `${ids.length}` : "0";
        $("selection-bar").classList.toggle("visible", ids.length > 0 && !state.studioOpen);
        $("sel-summary").textContent = `${ids.length} selected`;
        $("sel-chips").innerHTML = ids.length
          ? ids.map((id) => `<span class="q-chip">${esc(id)} <button type="button" data-unqueue="${esc(id)}">×</button></span>`).join("")
          : `<span style="font-size:12px;color:var(--faint);">All options included by default, or check specific ones on Cost Breakdown.</span>`;
        syncPromptOutput();
      }

      function openStudio(open) {
        state.studioOpen = open;
        $("studio-backdrop").classList.toggle("open", open);
        $("prompt-modes").querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("active", x.dataset.mode === state.promptMode));
        renderSelectionUI();
      }

      function openPasteModal() {
        $("paste-input").value = ""; state.parsedPaste = null;
        $("paste-preview").textContent = "Waiting for JSON…"; $("paste-preview").className = "pill";
        $("btn-apply-paste").disabled = true; $("paste-modal").classList.add("open");
        setTimeout(() => $("paste-input").focus(), 20);
      }

      function renderCmdResults(q) {
        const d = state.data; const term = String(q || "").trim().toLowerCase();
        const entries = [
          { label: "Action: Stress-Test Model", kind: "action", act: "stress" },
          { label: "Action: Paste AI Reply (ChatGPT / Claude)", kind: "action", act: "paste" },
          { label: "Action: Save cost-compare.js", kind: "action", act: "save" },
          { label: "Action: ✨ Remix with AI", kind: "action", act: "remix" },
          { label: "Action: Toggle Theme", kind: "action", act: "theme" },
          { label: "Action: Start Help Tour (?)", kind: "action", act: "tour" }
        ];
        (d.options || []).forEach((o) => entries.push({ label: `Option: ${o.name} — ${fmtMoney((o.monthlyFixedUsd || 0) + (o.monthlyVariableUsd || 0), 0)}/mo`, kind: "option", id: o.id }));
        (d.scenarios || []).forEach((s) => entries.push({ label: `Scenario: ${s.name}`, kind: "scenario", id: s.id }));
        const list = term ? entries.filter((x) => x.label.toLowerCase().includes(term)) : entries.slice(0, 10);
        $("cmd-results").innerHTML = list.slice(0, 12).map((x) => `
          <div class="cmd-item" data-cmd-kind="${esc(x.kind)}" data-cmd-id="${esc(x.id || "")}" data-cmd-act="${esc(x.act || "")}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.label)}</span>
            <span class="pill">${esc(x.kind)}</span>
          </div>
        `).join("") || `<div style="padding:14px;color:var(--faint);">No matches</div>`;
      }
      function openCmd() { renderCmdResults(""); $("cmd-modal").classList.add("open"); $("cmd-input").value = ""; setTimeout(() => $("cmd-input").focus(), 20); }

      function renderAll() {
        $("demo-banner").classList.toggle("visible", state.isDemo);
        applyBranding();
        renderCounts();
        renderMain();
        renderSelectionUI();
      }

      document.addEventListener("click", (e) => {
        const nav = e.target.closest(".nav-btn[data-tab]"); if (nav) { setTab(nav.dataset.tab); return; }
        if (e.target.matches(".opt-chk")) { const id = e.target.dataset.id; if (e.target.checked) state.selected.add(id); else state.selected.delete(id); renderSelectionUI(); return; }
        const unq = e.target.closest("[data-unqueue]"); if (unq) { state.selected.delete(unq.getAttribute("data-unqueue")); renderSelectionUI(); if (state.tab === "breakdown") renderMain(); return; }
        const appScen = e.target.closest("[data-apply-scenario]");
        if (appScen) {
          const s = (state.data.scenarios || []).find((x) => x.id === appScen.getAttribute("data-apply-scenario"));
          if (s) {
            state.data.model.usageScalePct = Number(s.usageScalePct || 100);
            state.data.model.monthlyGrowthPct = Number(s.monthlyGrowthPct || 0);
            state.data.model.horizonMonths = Number(s.horizonMonths || 12);
            markDirty(true);
            setTab("overview");
            toast(`Applied scenario: ${s.name}`);
          }
          return;
        }
        const cmd = e.target.closest(".cmd-item");
        if (cmd) {
          $("cmd-modal").classList.remove("open");
          const kind = cmd.dataset.cmdKind;
          if (kind === "action") {
            if (cmd.dataset.cmdAct === "stress") { state.promptMode = "stress-test"; openStudio(true); }
            else if (cmd.dataset.cmdAct === "paste") openPasteModal();
            else if (cmd.dataset.cmdAct === "save") saveSlateJs();
            else if (cmd.dataset.cmdAct === "remix") copyText(buildRemixPrompt(), "Remix prompt copied");
            else if (cmd.dataset.cmdAct === "theme") $("btn-theme").click();
            else if (cmd.dataset.cmdAct === "tour") startTour();
          } else if (kind === "option") setTab("breakdown");
          else if (kind === "scenario") setTab("scenarios");
        }
      });

      $("btn-theme").onclick = () => { const dark = document.documentElement.classList.toggle("dark"); try { localStorage.setItem(`agent-slate-theme:${SLATE_ID}`, dark ? "dark" : "light"); } catch {} applyBranding(dark ? "dark" : "light"); renderCharts(); };
      $("btn-reload").onclick = () => { const s = document.createElement("script"); s.src = `./cost-compare.js?t=${Date.now()}`; s.onload = () => { loadInitialData(); renderAll(); toast("Reloaded"); }; s.onerror = () => toast("No ./cost-compare.js found (Demo)"); document.body.appendChild(s); };
      $("btn-save-js").onclick = saveSlateJs;
      $("btn-open-file").onclick = openSlateFile;
      $("btn-reset-draft").onclick = () => { clearBrowserDraft(); loadInitialData(); renderAll(); toast("Draft cleared"); };
      $("btn-copy-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      $("btn-export").onclick = () => { const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "cost-compare.json"; a.click(); URL.revokeObjectURL(a.href); };
      $("file-import").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => loadFileText(r.result, f.name, null); r.readAsText(f); e.target.value = ""; };

      $("btn-stress-test").onclick = () => { state.promptMode = "stress-test"; openStudio(true); };
      $("btn-toggle-studio").onclick = () => openStudio(!state.studioOpen);
      $("btn-open-studio-bar").onclick = () => openStudio(true);
      $("btn-close-studio").onclick = () => openStudio(false);
      $("studio-backdrop").onclick = (e) => { if (e.target === $("studio-backdrop")) openStudio(false); };
      $("btn-clear-sel").onclick = $("btn-drawer-clear").onclick = () => { state.selected.clear(); renderSelectionUI(); if (state.tab === "breakdown") renderMain(); };
      $("prompt-modes").onclick = (e) => { const b = e.target.closest("[data-mode]"); if (!b) return; state.promptMode = b.dataset.mode; $("prompt-modes").querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("active", x === b)); syncPromptOutput(); };
      $("chk-include-assumptions").onchange = (e) => { state.includeAssumptions = e.target.checked; syncPromptOutput(); };
      $("prompt-extra").oninput = (e) => { state.extraNote = e.target.value; syncPromptOutput(); };
      $("btn-select-prompt").onclick = () => $("prompt-output").select();
      $("btn-copy-prompt").onclick = () => copyText($("prompt-output").value, "Prompt copied");

      $("btn-paste-reply").onclick = $("btn-studio-paste").onclick = openPasteModal;
      $("btn-close-paste").onclick = $("btn-cancel-paste").onclick = () => $("paste-modal").classList.remove("open");
      $("paste-modal").onclick = (e) => { if (e.target === $("paste-modal")) $("paste-modal").classList.remove("open"); };
      $("paste-input").oninput = (e) => {
        const obj = extractJsonFromReply(e.target.value);
        if (!obj) { state.parsedPaste = null; $("paste-preview").textContent = "No valid JSON object found yet…"; $("paste-preview").className = "pill pill-amber"; $("btn-apply-paste").disabled = true; return; }
        const merged = mergeIncomingPatch(state.data, obj);
        state.parsedPaste = merged; $("paste-preview").textContent = `Valid JSON detected · ${merged.summary}`; $("paste-preview").className = "pill pill-green"; $("btn-apply-paste").disabled = false;
      };
      $("btn-apply-paste").onclick = () => { if (!state.parsedPaste) return; state.data = state.parsedPaste.nextData; markDirty(true); $("paste-modal").classList.remove("open"); renderAll(); toast(`Applied (${state.parsedPaste.summary})`); };

      $("btn-open-cmd").onclick = openCmd;
      $("cmd-modal").onclick = (e) => { if (e.target === $("cmd-modal")) $("cmd-modal").classList.remove("open"); };
      $("cmd-input").oninput = (e) => renderCmdResults(e.target.value);

      const TOUR_STEPS = [
        { title: "Welcome to Cost Comparison Studio", body: "An offline-first TCO & financial comparison slate for comparing infrastructure or vendor choices over time.", tip: "Press ? anytime to replay this tour.", target: null, studio: false },
        { title: "Sensitivity Controls", body: "Adjust demand scale, time horizon (6–36 months), and monthly growth rate—charts and KPIs recalculate instantly.", tip: "Use the Baseline and Vs selectors to compare any two choices.", tab: "overview", target: ".controls-bar", studio: false },
        { title: "Cumulative Spend & Monthly Breakdown", body: "Compare cumulative spend curves side by side alongside stacked monthly cost categories.", tip: "Hover chart points or bars for exact numbers.", tab: "overview", target: ".charts-grid", studio: false },
        { title: "Category Breakdown & Trade-Offs", body: "Inspect line-by-line monthly costs, unit rates, advantages, and trade-offs across all choices.", tip: "Check options to target specific choices in Prompt Studio.", tab: "breakdown", target: "#main-host", studio: false },
        { title: "Stress-Test with Your Agent", body: "Compile structured prompts to challenge assumptions, add options, or refresh numbers from real workspace billing.", tip: "Works with any coding agent or ChatGPT / Claude Desktop.", target: "#btn-stress-test", studio: false }
      ];

      function initTourBadge() {
        let seen = false;
        try { seen = localStorage.getItem(TOUR_KEY) === "1"; } catch {}
        const dot = $("tour-dot");
        if (dot) dot.classList.toggle("seen", seen);
      }
      function positionTourCard(rect, hasSpot) {
        const card = $("tour-card"), cw = card.offsetWidth || 340, ch = card.offsetHeight || 190, vw = window.innerWidth, vh = window.innerHeight;
        let top, left;
        if (hasSpot) {
          const pad = 12, below = vh - (rect.bottom + pad), above = rect.top - pad;
          top = below >= ch || below >= above ? rect.bottom + pad : rect.top - ch - pad;
          left = rect.left;
        } else { top = Math.round((vh - ch) / 2); left = Math.round((vw - cw) / 2); }
        card.style.top = `${Math.max(12, Math.min(vh - ch - 12, top))}px`;
        card.style.left = `${Math.max(12, Math.min(vw - cw - 12, left))}px`;
      }
      function renderTourStep() {
        if (!state.tourOpen) return;
        const step = TOUR_STEPS[state.tourIdx] || TOUR_STEPS[0];
        if (step.tab && state.tab !== step.tab) setTab(step.tab);
        if (typeof step.studio === "boolean" && state.studioOpen !== step.studio) openStudio(step.studio);
        const targetEl = step.target ? document.querySelector(step.target) : null;
        if (targetEl && typeof targetEl.scrollIntoView === "function") targetEl.scrollIntoView({ block: "nearest", inline: "nearest" });
        const rect = targetEl ? targetEl.getBoundingClientRect() : null;
        const hasSpot = !!(rect && rect.width > 0 && rect.height > 0);
        $("tour-backdrop").classList.add("open");
        $("tour-backdrop").classList.toggle("has-spot", hasSpot);
        const spot = $("tour-spotlight");
        if (hasSpot) {
          spot.style.top = `${Math.max(2, rect.top - 4)}px`; spot.style.left = `${Math.max(2, rect.left - 4)}px`;
          spot.style.width = `${rect.width + 8}px`; spot.style.height = `${rect.height + 8}px`;
          spot.classList.add("open");
        } else spot.classList.remove("open");
        $("tour-step-lbl").textContent = `Step ${state.tourIdx + 1} of ${TOUR_STEPS.length}`;
        $("tour-title").textContent = step.title;
        $("tour-body").textContent = step.body;
        $("tour-tip").textContent = step.tip || "";
        $("tour-tip").style.display = step.tip ? "block" : "none";
        $("tour-dots").innerHTML = TOUR_STEPS.map((_, i) => `<span class="tour-pip ${i === state.tourIdx ? "active" : ""}"></span>`).join("");
        $("tour-prev").disabled = state.tourIdx === 0;
        $("tour-next").textContent = state.tourIdx === TOUR_STEPS.length - 1 ? "Done" : "Next";
        $("tour-card").classList.add("open");
        positionTourCard(rect, hasSpot);
      }
      function startTour() { $("cmd-modal").classList.remove("open"); $("paste-modal").classList.remove("open"); state.tourOpen = true; state.tourIdx = 0; renderTourStep(); }
      function endTour(markSeen) {
        state.tourOpen = false;
        $("tour-backdrop").classList.remove("open", "has-spot"); $("tour-spotlight").classList.remove("open"); $("tour-card").classList.remove("open");
        if (markSeen) { try { localStorage.setItem(TOUR_KEY, "1"); } catch {} initTourBadge(); }
      }
      $("btn-start-tour").onclick = startTour;
      $("btn-banner-tour").onclick = startTour;
      $("tour-close").onclick = () => endTour(true);
      $("tour-skip").onclick = () => endTour(true);
      $("tour-backdrop").onclick = () => endTour(true);
      $("tour-prev").onclick = () => { if (state.tourIdx > 0) { state.tourIdx -= 1; renderTourStep(); } };
      $("tour-next").onclick = () => { if (state.tourIdx < TOUR_STEPS.length - 1) { state.tourIdx += 1; renderTourStep(); } else { endTour(true); toast("Tour complete — press ? anytime to replay"); } };

      window.addEventListener("resize", () => {
        activeCharts.forEach((ch) => { try { ch.resize(); } catch {} });
        if (state.tourOpen) renderTourStep();
      });
      document.addEventListener("keydown", (e) => {
        const inField = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); endTour(false); openCmd(); return; }
        if (state.tourOpen) {
          if (e.key === "Escape") { e.preventDefault(); endTour(true); return; }
          if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); $("tour-next").click(); return; }
          if (e.key === "ArrowLeft") { e.preventDefault(); $("tour-prev").click(); return; }
        }
        if (e.key === "/" && !inField) { e.preventDefault(); openCmd(); }
        else if (e.key === "?" && !inField) { e.preventDefault(); startTour(); }
        else if (e.key === "Escape") { $("cmd-modal").classList.remove("open"); $("paste-modal").classList.remove("open"); openStudio(false); }
      });

      loadInitialData();
      initTourBadge();
      renderAll();
    })();
