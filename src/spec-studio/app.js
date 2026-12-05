    (function () {
      const MANIFEST = JSON.parse(document.getElementById("agent-slate-manifest").textContent);
      const SLATE_ID = MANIFEST.id;
      const DRAFT_KEY = `agent-slate-draft:${SLATE_ID}`;
      const TOUR_KEY = `agent-slate-tour-seen:${SLATE_ID}`;
      const VALID_TABS = ["overview", "decisions", "risks", "guardrails", "schema"];

      const DEMO_DATA = {
        schemaVersion: "1.0",
        project: {
          name: "Shipyard",
          subtitle: "RFC-007 · Multiplayer Comments & Live Presence",
          ownerName: "Alex",
          workspaceRoot: "/Users/alex/code/shipyard",
          updatedAt: "2026-12-01T10:00:00Z",
          updatedBy: "claude",
          ui: {
            title: "Spec Studio",
            badgeText: "SS",
            browserTabTitle: "Shipyard · Spec & Decision Studio",
            accentColor: "#4f46e5",
            sidebarColor: "",
            surfaceTint: "neutral",
            defaultMode: "system",
            density: "comfortable",
            faviconColor: "#4f46e5"
          }
        },
        overview: {
          specTitle: "RFC-007: Real-Time Preview Comments & Live Cursors",
          status: "in-review",
          targetRelease: "v1.1.0",
          headline: "2 of 5 architecture decisions locked; realtime transport, auth token boundary, and thread storage await founder sign-off.",
          summary: "Lets teammates and clients pin comments directly onto any **Shipyard preview URL** (like Figma / Vercel Toolbar) without adding a heavy runtime SDK.\n\n- **Zero repo edits:** injected cleanly at the edge proxy for `text/html`.\n- **Security first:** isolated cross-origin auth boundary.",
          highlights: [
            "Toolbar injects at the edge proxy only for authenticated workspace collaborators.",
            "Once all 5 decisions lock, implementation splits cleanly across shipyard-api and shipyard-web."
          ]
        },
        decisions: [
          {
            id: "DEC-01",
            area: "Injection",
            question: "How should the comment toolbar be injected into preview deployments?",
            status: "decided",
            chosenOptionId: "OPT-A",
            recommendedOptionId: "OPT-A",
            context: "Users should see comments on any `Next.js` / `Astro` / `Vite` preview without modifying their repo code.",
            humanNote: "Keep opt-out header `X-Shipyard-Toolbar: off` for customer API routes.",
            options: [
              { id: "OPT-A", title: "Edge proxy HTML transform (<script> inject on text/html)", effort: "S", summary: "Inject lightweight shadow-DOM toolbar bundle at the reverse proxy for HTML responses.", pros: ["Zero code changes in user repo", "Works for any framework"], cons: ["Must skip non-HTML & CSP-strict routes cleanly"] },
              { id: "OPT-B", title: "Require npm SDK package in user app", effort: "M", summary: "Publish @shipyard/toolbar React/Vue package.", pros: ["Clean CSP compliance"], cons: ["High friction for vibecoders; breaks zero-config promise"] }
            ]
          },
          {
            id: "DEC-02",
            area: "Realtime",
            question: "Which transport powers live comment updates and presence cursors?",
            status: "open",
            chosenOptionId: "",
            recommendedOptionId: "OPT-A",
            context: "We already run SSE for build logs; adding a stateful WebSocket cluster adds ops surface.",
            humanNote: "",
            options: [
              { id: "OPT-A", title: "SSE stream + REST POST mutations (no cursors in v1)", effort: "S", summary: "Use existing Fastify SSE endpoint for new comments/resolutions; defer live mouse cursors to v1.2.", pros: ["Reuses existing SSE infra", "Zero sticky-session complexity", "Ships in 2 days"], cons: ["No 60fps multiplayer cursors in v1"] },
              { id: "OPT-B", title: "Dedicated WebSocket room server (Yjs / PartyKit)", effort: "L", summary: "Run stateful WebSocket rooms for cursors and instant typing indicators.", pros: ["True 60fps cursor presence"], cons: ["New stateful server & horizontal pub/sub required"] }
            ]
          },
          {
            id: "DEC-03",
            area: "Auth",
            question: "How does the injected toolbar authenticate on arbitrary preview subdomains?",
            status: "open",
            chosenOptionId: "",
            recommendedOptionId: "OPT-B",
            context: "Preview URLs live on *.shipyard.app while the main dashboard session cookie is scoped to app.shipyard.dev.",
            humanNote: "",
            options: [
              { id: "OPT-A", title: "Wildcard parent-domain cookie on .shipyard.app", effort: "S", summary: "Share session cookie across all preview subdomains.", pros: ["Simple browser cookie flow"], cons: ["CRITICAL: untrusted user preview JS could read non-HttpOnly context or CSRF same-site origins"] },
              { id: "OPT-B", title: "Short-lived scoped JWT minted via OAuth popup + postMessage iframe", effort: "M", summary: "Render toolbar UI inside an isolated app.shipyard.dev iframe communicating via strict origin-checked postMessage.", pros: ["Complete XSS isolation from user preview code", "Clean RBAC per preview"], cons: ["Slightly more postMessage boilerplate"] }
            ]
          },
          {
            id: "DEC-04",
            area: "Storage",
            question: "How are pinned DOM coordinates anchored when code changes across pushes?",
            status: "decided",
            chosenOptionId: "OPT-B",
            recommendedOptionId: "OPT-B",
            context: "CSS selectors break when Tailwind classes or layout divs shift between commits.",
            humanNote: "Always save viewport screenshot crop alongside anchor.",
            options: [
              { id: "OPT-A", title: "Strict CSS selector path only", effort: "XS", summary: "Store document.querySelector path.", pros: ["Trivial implementation"], cons: ["Breaks on minor DOM edits"] },
              { id: "OPT-B", title: "Multi-signal anchor (data-testid / text snippet / relative bbox) + screenshot crop", effort: "M", summary: "Store resilient selector fallback chain plus a 320x200 WebP context crop.", pros: ["Never loses visual context even if element is deleted"], cons: ["Small R2 storage per comment"] }
            ]
          },
          {
            id: "DEC-05",
            area: "Access",
            question: "Can external clients comment via a share link without creating a Shipyard account?",
            status: "open",
            chosenOptionId: "",
            recommendedOptionId: "OPT-A",
            context: "Freelancers and agencies want clients to leave feedback without an account signup wall.",
            humanNote: "",
            options: [
              { id: "OPT-A", title: "Signed guest invite link (name + email capture, rate-limited)", effort: "S", summary: "Owner generates an unguessable ?commentToken=... link for client review.", pros: ["Huge agency/freelancer delight"], cons: ["Requires Turnstile/rate-limit spam guard"] },
              { id: "OPT-B", title: "Workspace members only for v1.1", effort: "XS", summary: "Require GitHub/Google sign-in.", pros: ["Zero spam surface"], cons: ["Clients bounce at login screen"] }
            ]
          }
        ],
        risks: [
          { id: "RSK-01", title: "Preview user code interfering with or snooping toolbar auth tokens", severity: "critical", likelihood: "medium", status: "open", mitigation: "Isolate toolbar UI inside a cross-origin app.shipyard.dev iframe (DEC-03 OPT-B)." },
          { id: "RSK-02", title: "Strict CSP on user Next.js apps blocking injected toolbar script", severity: "medium", likelihood: "high", status: "mitigated", mitigation: "Edge proxy appends nonce or 'self' hash only on authenticated preview responses." },
          { id: "RSK-03", title: "Guest comment link abuse / spam floods", severity: "medium", likelihood: "low", status: "open", mitigation: "Per-token sliding-window rate limit (30 comments/hr) + one-click link revoke." }
        ],
        scope: {
          in: [
            "Pin comment threads to coordinates + element anchors on any HTML preview",
            "Resolve/reopen threads and jump from dashboard directly to preview coordinate",
            "Automatic 320x200 context screenshot crop stored in R2"
          ],
          out: [
            "60fps live multiplayer mouse cursors (deferred unless DEC-02 OPT-B chosen)",
            "Video/screen recording annotations (v1.3+)",
            "Linear/Jira two-way sync (v1.2+)"
          ]
        },
        guardrails: [
          { id: "GR-01", area: "Security", rule: "Toolbar auth credentials must NEVER be accessible to untrusted user preview JavaScript.", why: "Prevents any previewed repo from stealing workspace session tokens." },
          { id: "GR-02", area: "Performance", rule: "Toolbar loader must add < 18KB gzipped and zero layout shift to the previewed page.", why: "Keeps Lighthouse/CWV metrics on previews accurate." },
          { id: "GR-03", area: "Zero-Config", rule: "Never require users to edit package.json or app code to enable preview comments.", why: "Core Shipyard value proposition for vibecoders." }
        ]
      };

      const UI_PRESETS = [
        { name: "Linear Indigo", accentColor: "#4f46e5", sidebarColor: "", surfaceTint: "neutral", defaultMode: "system" },
        { name: "Warm Paper", accentColor: "#c25934", sidebarColor: "", surfaceTint: "warm", defaultMode: "light" },
        { name: "Deep Emerald", accentColor: "#0d9488", sidebarColor: "#0b352c", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Navy Classic", accentColor: "#2b50d8", sidebarColor: "#10203d", surfaceTint: "cool", defaultMode: "light" },
        { name: "Crimson Berry", accentColor: "#e11d48", sidebarColor: "#3b1024", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Obsidian Cyan", accentColor: "#0891b2", sidebarColor: "#090b10", surfaceTint: "obsidian", defaultMode: "dark" }
      ];

      const state = {
        data: null, isDemo: false, hasDraft: false, fileHandle: null, dirty: false,
        tab: "overview", statusFilter: "all", search: "", focusedId: null, density: "comfortable",
        noteViewMode: "write", specPreviewMode: "rendered",
        selected: new Set(), studioOpen: false, promptMode: "compile-spec", includeGuardrails: true, extraNote: "", parsedPaste: null,
        tourOpen: false, tourIdx: 0
      };

      const $ = (id) => document.getElementById(id);
      function esc(v) { return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
      function renderMarkdownSafe(md) {
        const src = String(md == null ? "" : md).trim();
        if (!src) return "";
        if (window.marked && typeof window.marked.parse === "function") {
          try {
            const renderer = new window.marked.Renderer();
            renderer.html = (tok) => esc(typeof tok === "string" ? tok : (tok?.raw ?? tok?.text ?? ""));
            renderer.link = function (tok) {
              const label = tok && tok.tokens && this.parser ? this.parser.parseInline(tok.tokens) : esc(tok?.text || "");
              const href = tok && tok.href ? String(tok.href) : "";
              return `<span class="md-link-badge" title="${esc(href)}">${label}${href ? ` <code>${esc(href)}</code>` : ""}</span>`;
            };
            renderer.image = (tok) => `<span class="pill pill-mono">[img: ${esc(tok?.text || tok?.alt || tok?.href || "")}]</span>`;
            return window.marked.parse(src, { renderer, gfm: true, breaks: true });
          } catch {}
        }
        return `<p>${esc(src).replace(/\n/g, "<br/>")}</p>`;
      }
      function toast(msg) { const el = $("toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2300); }
      async function copyText(text, okMsg) {
        try { await navigator.clipboard.writeText(text); toast(okMsg || "Copied"); }
        catch { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); toast(okMsg || "Copied"); }
      }
      function stripEnvelope(raw) {
        return String(raw || "").trim()
          .replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/, "")
          .replace(/^\s*window\.STATUS_TRACKER_DATA\s*=\s*/, "").replace(/;\s*$/, "");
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
        const isFull = Boolean(incoming.schemaVersion || (incoming.project && incoming.overview && Array.isArray(incoming.decisions)));
        let added = 0, updated = 0;
        if (isFull) {
          const prevUi = (cur.project && cur.project.ui) || {};
          const next = JSON.parse(JSON.stringify(incoming));
          next.project = next.project || {};
          if (!next.project.ui && Object.keys(prevUi).length) next.project.ui = prevUi;
          next.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
          return { nextData: next, summary: `Full replacement (${(next.decisions || []).length} decisions)` };
        }
        if (incoming.project) { const prevUi = (cur.project && cur.project.ui) || {}; cur.project = Object.assign({}, cur.project || {}, incoming.project); if (!incoming.project.ui && Object.keys(prevUi).length) cur.project.ui = prevUi; }
        if (incoming.overview) cur.overview = Object.assign({}, cur.overview || {}, incoming.overview);
        if (incoming.scope) cur.scope = Object.assign({}, cur.scope || {}, incoming.scope);
        for (const key of ["decisions", "risks", "guardrails"]) {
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
        const label = (text || "S").slice(0, 3).toUpperCase(); const fs = label.length === 1 ? 34 : label.length === 2 ? 26 : 20;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg || "#4f46e5"}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="${fs}">${esc(label)}</text></svg>`;
        let link = document.querySelector("link[rel='icon']"); if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
        link.href = "data:image/svg+xml," + encodeURIComponent(svg);
      }
      function mergedUi() { const wsUi = (window.__AGENT_SLATES__ && window.__AGENT_SLATES__.workspace && window.__AGENT_SLATES__.workspace.ui) || {}; const proj = (state.data && state.data.project) || {}; return Object.assign({}, wsUi, proj.ui || {}); }
      function applyBranding(overrideMode) {
        const proj = (state.data && state.data.project) || {}; const ui = mergedUi(); const root = document.documentElement;
        let savedMode = null; try { savedMode = localStorage.getItem(`agent-slate-theme:${SLATE_ID}`); } catch {}
        const mode = overrideMode || savedMode || ui.defaultMode || "system";
        const isDark = mode === "dark" || (mode === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
        root.classList.toggle("dark", isDark);
        root.setAttribute("data-tint", ["neutral","warm","cool","obsidian"].includes(ui.surfaceTint) ? ui.surfaceTint : "neutral");
        if (!state._densityTouched && (ui.density === "compact" || ui.density === "comfortable")) state.density = ui.density;
        const accent = ui.accentColor || ui.headerAccent || ""; const rgb = hexToRgb(accent);
        if (rgb) { root.style.setProperty("--accent", accent); root.style.setProperty("--accent-soft", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.16 : 0.1})`); root.style.setProperty("--accent-border", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.36 : 0.28})`); }
        else { root.style.removeProperty("--accent"); root.style.removeProperty("--accent-soft"); root.style.removeProperty("--accent-border"); }
        const sb = $("sidebar"); const sbColor = ui.sidebarColor !== undefined ? ui.sidebarColor : (ui.headerColor || "");
        sb.classList.remove("sb-custom-dark", "sb-custom-light");
        if (sbColor && hexToRgb(sbColor)) { sb.style.setProperty("--sb-bg", sbColor); const lum = hexLuminance(sbColor); sb.classList.add(lum !== null && lum > 0.48 ? "sb-custom-light" : "sb-custom-dark"); }
        else sb.style.removeProperty("--sb-bg");
        const badge = (ui.badgeText || "SS").slice(0, 3).toUpperCase();
        $("hdr-mark").textContent = badge;
        $("hdr-title").textContent = ui.title || proj.name || MANIFEST.name;
        $("hdr-ver").textContent = state.isDemo ? `demo · v${MANIFEST.version}` : `${MANIFEST.id} · v${MANIFEST.version}`;
        $("hdr-sub").textContent = `${proj.subtitle || MANIFEST.description}`;
        $("hdr-mode-pill").innerHTML = state.isDemo ? '<span class="dot dot-amber"></span> Demo Preview' : '<span class="dot dot-green"></span> Live';
        document.title = ui.browserTabTitle || `${ui.title || proj.name || "Project"} · Spec Studio`;
        updateFavicon(badge, ui.faviconColor || accent || "#4f46e5");
      }

      function renderCounts() {
        const d = state.data;
        const openDec = (d.decisions || []).filter((x) => !x.chosenOptionId && x.status !== "decided").length;
        const dcEl = $("cnt-decisions");
        dcEl.textContent = openDec ? `${openDec} open` : String((d.decisions || []).length);
        dcEl.className = "nav-count" + (openDec ? " nav-alert" : "");
        $("cnt-risks").textContent = (d.risks || []).length;
        $("cnt-guardrails").textContent = (d.guardrails || []).length;
        document.querySelectorAll(".nav-btn[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));
      }

      function setTab(tab) {
        if (!VALID_TABS.includes(tab)) tab = "overview";
        state.tab = tab;
        renderCounts();
        renderMain();
      }

      function getFilteredDecisions() {
        return (state.data.decisions || []).filter((dec) => {
          const isDecided = Boolean(dec.chosenOptionId) || dec.status === "decided";
          if (state.statusFilter === "open" && isDecided) return false;
          if (state.statusFilter === "decided" && !isDecided) return false;
          if (state.search.trim()) {
            const q = state.search.trim().toLowerCase();
            if (![dec.id, dec.area, dec.question, dec.context, (dec.options || []).map((o) => o.title).join(" ")].join(" ").toLowerCase().includes(q)) return false;
          }
          return true;
        });
      }

      function renderDecisionRowsOnly() {
        const host = $("dec-rows-host");
        if (!host) return;
        host.className = "rows-host " + (state.density === "compact" ? "compact" : "");
        const items = getFilteredDecisions();
        if (!items.length) { host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--faint);">No decisions match current filter.</div>`; return; }
        if (!state.focusedId || !items.some((x) => x.id === state.focusedId)) state.focusedId = items[0].id;
        host.innerHTML = items.map((dec) => {
          const decided = Boolean(dec.chosenOptionId) || dec.status === "decided";
          return `
            <div class="dec-row ${state.focusedId === dec.id ? "focused" : ""}" data-focus-dec="${esc(dec.id)}">
              <input type="checkbox" class="chk dec-chk" data-id="${esc(dec.id)}" ${state.selected.has(dec.id) ? "checked" : ""} />
              <span class="dot ${decided ? "dot-green" : "dot-amber"}"></span>
              <span style="font-family:var(--font-mono);font-size:12px;color:var(--faint);">${esc(dec.id)}</span>
              <span style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(dec.question)}</span>
              <span class="pill ${decided ? "pill-green" : "pill-amber"}">${decided ? esc(dec.chosenOptionId || "Decided") : "Open"}</span>
            </div>
          `;
        }).join("");
      }

      function renderDecisionInspector() {
        const host = $("dec-inspector-host");
        if (!host) return;
        const dec = (state.data.decisions || []).find((x) => x.id === state.focusedId) || (state.data.decisions || [])[0];
        if (!dec) { host.innerHTML = `<div style="color:var(--faint);">Select a decision to inspect.</div>`; return; }
        const queued = state.selected.has(dec.id);
        host.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="display:flex;gap:6px;align-items:center;">
              <span class="pill pill-mono">${esc(dec.id)}</span>
              <span class="pill">${esc(dec.area)}</span>
            </div>
            <button class="btn btn-sm ${queued ? "btn-accent" : ""}" data-toggle-queue="${esc(dec.id)}">${queued ? "✓ Queued" : "+ Queue"}</button>
          </div>
          <h2 style="margin:12px 0 6px;font-size:15.5px;line-height:1.35;">${esc(dec.question)}</h2>
          <div class="md-body" style="color:var(--muted);">${renderMarkdownSafe(dec.context)}</div>

          <div class="insp-block">
            <div class="insp-lbl">Click an option to lock your choice</div>
            <div style="display:grid;gap:9px;margin-top:6px;">
              ${(dec.options || []).map((opt) => {
                const chosen = dec.chosenOptionId === opt.id;
                const rec = dec.recommendedOptionId === opt.id;
                return `
                  <div class="opt-card ${chosen ? "chosen" : ""}" data-pick-opt="${esc(dec.id)}:${esc(opt.id)}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
                      <strong style="font-size:13px;">${chosen ? "✓ " : ""}${esc(opt.id)} · ${esc(opt.title)}</strong>
                      <div style="display:flex;gap:4px;">
                        ${rec ? `<span class="pill pill-accent">Recommended</span>` : ""}
                        <span class="pill">Effort ${esc(opt.effort || "M")}</span>
                      </div>
                    </div>
                    <div class="md-body" style="font-size:12.5px;color:var(--muted);margin-bottom:6px;">${renderMarkdownSafe(opt.summary)}</div>
                    <div style="font-size:12px;display:grid;gap:2px;">
                      ${(opt.pros || []).map((p) => `<div style="color:var(--green);">+ ${esc(p)}</div>`).join("")}
                      ${(opt.cons || []).map((c) => `<div style="color:var(--amber);">− ${esc(c)}</div>`).join("")}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="insp-block">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="insp-lbl" style="margin:0;">Your constraint / note (Markdown supported)</div>
              <div style="display:inline-flex;border:1px solid var(--border);border-radius:6px;padding:2px;background:var(--surface-2);">
                <button type="button" class="seg-tab ${state.noteViewMode !== "preview" ? "active" : ""}" data-note-mode="write" style="padding:2px 8px;font-size:11px;">Write</button>
                <button type="button" class="seg-tab ${state.noteViewMode === "preview" ? "active" : ""}" data-note-mode="preview" style="padding:2px 8px;font-size:11px;">Preview (Marked)</button>
              </div>
            </div>
            ${state.noteViewMode === "preview"
              ? `<div class="panel panel-pad md-body" style="min-height:66px;padding:8px 10px;">${dec.humanNote ? renderMarkdownSafe(dec.humanNote) : `<span style="color:var(--faint);">No constraint note written yet.</span>`}</div>`
              : `<textarea id="dec-human-note" class="textarea" style="width:100%;min-height:66px;" placeholder="Add a constraint or Markdown note (supports **bold**, \`code\`, lists)…">${esc(dec.humanNote || "")}</textarea>`
            }
          </div>
        `;
        if ($("dec-human-note")) {
          $("dec-human-note").oninput = (e) => { dec.humanNote = e.target.value; markDirty(true); syncPromptOutput(); };
        }
        host.querySelectorAll("[data-note-mode]").forEach((btn) => {
          btn.onclick = () => {
            state.noteViewMode = btn.getAttribute("data-note-mode");
            renderDecisionInspector();
          };
        });
      }

      function renderMain() {
        const d = state.data;
        const host = $("main-host");
        host.classList.toggle("full-bleed", state.tab === "decisions");
        const ov = d.overview || {};
        const decs = d.decisions || [];
        const decidedCount = decs.filter((x) => Boolean(x.chosenOptionId) || x.status === "decided").length;
        const openCount = decs.length - decidedCount;
        const pct = decs.length ? Math.round((decidedCount / decs.length) * 100) : 0;

        if (state.tab === "overview") {
          $("view-title").textContent = "Overview";
          host.innerHTML = `
            <div class="metric-strip">
              <div class="metric-cell"><div class="metric-lbl">Spec Readiness</div><div class="metric-val" style="color:var(--accent);">${pct}%</div><div class="metric-sub">${decidedCount} of ${decs.length} locked</div></div>
              <div class="metric-cell"><div class="metric-lbl">Open Questions</div><div class="metric-val" style="color:var(--amber);">${openCount}</div><div class="metric-sub">Need option selection</div></div>
              <div class="metric-cell"><div class="metric-lbl">Open Risks</div><div class="metric-val">${(d.risks || []).filter((r) => r.status === "open").length}</div><div class="metric-sub">Of ${(d.risks || []).length} tracked</div></div>
              <div class="metric-cell"><div class="metric-lbl">Target Release</div><div class="metric-val">${esc(ov.targetRelease || "—")}</div><div class="metric-sub">Status: ${esc(ov.status || "draft")}</div></div>
            </div>

            <div class="panel panel-pad" style="margin-bottom:16px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
                <div>
                  <h2 style="margin:0;font-size:16.5px;">${esc(ov.specTitle || "Design Spec")}</h2>
                  <p style="margin:4px 0 0;font-weight:500;">${esc(ov.headline || "")}</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-go-decisions">Review Decisions →</button>
                  <button class="btn btn-accent btn-sm" id="btn-ov-compile">✦ Compile Spec Prompt</button>
                </div>
              </div>
              <div class="md-body" style="margin:6px 0 10px;color:var(--muted);">${renderMarkdownSafe(ov.summary || "")}</div>
              <div style="height:6px;border-radius:999px;background:var(--surface-2);overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:var(--accent);"></div>
              </div>
            </div>

            <div class="grid-2" style="margin-bottom:16px;">
              <div class="panel panel-pad">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);margin-bottom:8px;">Open Decisions (${openCount})</div>
                <div style="display:grid;gap:8px;">
                  ${decs.filter((x) => !x.chosenOptionId && x.status !== "decided").map((dec) => `
                    <div style="padding:9px 11px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);display:flex;justify-content:space-between;gap:8px;align-items:center;">
                      <div><strong>${esc(dec.id)}</strong> · ${esc(dec.question)}</div>
                      <button class="btn btn-sm" data-jump-dec="${esc(dec.id)}">Pick Option</button>
                    </div>
                  `).join("") || `<div style="color:var(--green);">All decisions locked! Ready to compile implementation spec.</div>`}
                </div>
              </div>
              <div class="panel panel-pad">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);margin-bottom:8px;">In Scope vs Out of Scope</div>
                <div style="font-size:12.5px;display:grid;gap:4px;">
                  ${((d.scope && d.scope.in) || []).map((s) => `<div style="color:var(--green);">✓ ${esc(s)}</div>`).join("")}
                  ${((d.scope && d.scope.out) || []).map((s) => `<div style="color:var(--faint);">✕ ${esc(s)}</div>`).join("")}
                </div>
              </div>
            </div>

            <div class="panel panel-pad" id="spec-markdown-panel">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h3 style="margin:0;font-size:14.5px;">Compiled Spec Preview (Marked GFM)</h3>
                  <div style="font-size:12px;color:var(--muted);">Live Markdown preview of your locked decisions, owner constraints, and guardrails.</div>
                </div>
                <div style="display:flex;gap:6px;align-items:center;">
                  <div style="display:inline-flex;border:1px solid var(--border);border-radius:6px;padding:2px;background:var(--surface-2);">
                    <button type="button" class="seg-tab ${state.specPreviewMode !== "raw" ? "active" : ""}" data-spec-view="rendered">Rendered (Marked)</button>
                    <button type="button" class="seg-tab ${state.specPreviewMode === "raw" ? "active" : ""}" data-spec-view="raw">Raw Markdown</button>
                  </div>
                  <button type="button" class="btn btn-sm" id="btn-copy-spec-md">Copy Markdown</button>
                </div>
              </div>
              ${state.specPreviewMode === "raw"
                ? `<pre style="margin:0;padding:12px;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);overflow-x:auto;font-family:var(--font-mono);font-size:12px;white-space:pre-wrap;">${esc(compilePrompt())}</pre>`
                : `<div class="md-body" style="padding:12px;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);max-height:360px;overflow:auto;">${renderMarkdownSafe(compilePrompt())}</div>`
              }
            </div>
          `;
          $("btn-go-decisions").onclick = () => setTab("decisions");
          $("btn-ov-compile").onclick = () => { state.promptMode = "compile-spec"; openStudio(true); };
          $("btn-copy-spec-md").onclick = () => copyText(compilePrompt(), "Compiled spec Markdown copied");
          host.querySelectorAll("[data-spec-view]").forEach((btn) => {
            btn.onclick = () => {
              state.specPreviewMode = btn.getAttribute("data-spec-view");
              renderMain();
            };
          });
        } else if (state.tab === "decisions") {
          $("view-title").textContent = "Decisions";
          host.innerHTML = `
            <div class="split-layout">
              <div class="split-master">
                <div class="status-tabs" id="dec-pills">
                  ${[["all","All"],["open","Open"],["decided","Locked"]].map(([k,l]) => `<button class="seg-tab ${state.statusFilter === k ? "active" : ""}" data-status="${k}">${l}</button>`).join("")}
                </div>
                <div class="filter-strip">
                  <input id="dec-search" class="input" style="flex:1;min-width:180px;" placeholder="Filter decisions…" value="${esc(state.search)}" />
                  <button class="btn btn-sm" id="btn-density">Density: ${state.density === "compact" ? "Compact" : "Comfortable"}</button>
                </div>
                <div class="rows-host" id="dec-rows-host"></div>
              </div>
              <aside class="inspector" id="dec-inspector-host"></aside>
            </div>
          `;
          renderDecisionRowsOnly();
          renderDecisionInspector();
          $("dec-search").oninput = (e) => { state.search = e.target.value; renderDecisionRowsOnly(); renderDecisionInspector(); };
          $("btn-density").onclick = (e) => { state._densityTouched = true; state.density = state.density === "compact" ? "comfortable" : "compact"; e.target.textContent = "Density: " + (state.density === "compact" ? "Compact" : "Comfortable"); renderDecisionRowsOnly(); };
          $("dec-pills").onclick = (e) => { const b = e.target.closest("[data-status]"); if (!b) return; state.statusFilter = b.dataset.status; $("dec-pills").querySelectorAll("[data-status]").forEach((x) => x.classList.toggle("active", x === b)); renderDecisionRowsOnly(); renderDecisionInspector(); };
        } else if (state.tab === "risks") {
          $("view-title").textContent = "Risks & Scope";
          host.innerHTML = `
            <div style="display:grid;gap:10px;margin-bottom:16px;">
              ${(d.risks || []).map((r) => `
                <div class="panel panel-pad" style="border-left:3px solid ${r.severity === "critical" ? "var(--red)" : "var(--amber)"};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                    <div style="display:flex;gap:6px;align-items:center;">
                      <span class="pill pill-mono">${esc(r.id)}</span>
                      <span class="pill ${r.severity === "critical" ? "pill-red" : "pill-amber"}">${esc(r.severity)}</span>
                      <strong>${esc(r.title)}</strong>
                    </div>
                    <select class="select" data-risk-status="${esc(r.id)}" style="padding:2px 7px;font-size:12px;">
                      ${["open","mitigated","accepted"].map((s) => `<option value="${s}" ${r.status === s ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                  </div>
                  <div class="md-body" style="font-size:12.5px;color:var(--muted);"><strong>Mitigation:</strong> ${renderMarkdownSafe(r.mitigation)}</div>
                </div>
              `).join("")}
            </div>
            <div class="grid-2">
              <div class="panel panel-pad"><h3 style="margin:0 0 8px;font-size:14px;">In Scope</h3>${((d.scope && d.scope.in) || []).map((s) => `<div style="margin-bottom:4px;color:var(--green);">✓ ${esc(s)}</div>`).join("")}</div>
              <div class="panel panel-pad"><h3 style="margin:0 0 8px;font-size:14px;">Out of Scope</h3>${((d.scope && d.scope.out) || []).map((s) => `<div style="margin-bottom:4px;color:var(--muted);">✕ ${esc(s)}</div>`).join("")}</div>
            </div>
          `;
        } else if (state.tab === "guardrails") {
          $("view-title").textContent = "Guardrails";
          host.innerHTML = `<div style="display:grid;gap:10px;">${(d.guardrails || []).map((g) => `
            <div class="panel panel-pad">
              <div style="display:flex;gap:6px;margin-bottom:5px;"><span class="pill pill-mono">${esc(g.id)}</span><span class="pill pill-accent">${esc(g.area)}</span></div>
              <div style="font-weight:650;margin-bottom:3px;">${esc(g.rule)}</div>
              <div style="font-size:12.5px;color:var(--muted);">${esc(g.why)}</div>
            </div>
          `).join("")}</div>`;
        } else if (state.tab === "schema") {
          $("view-title").textContent = "Schema & Theme";
          const ui = mergedUi();
          const valCmd = `node -e 'const fs=require("fs"),r=fs.readFileSync("spec-studio.js","utf8"); JSON.parse(r.replace(/^\\s*\\(window\\.__AGENT_SLATES__\\s*\\|\\|=\\s*\\{\\}\\)\\[[^\\]]+\\]\\s*=\\s*/,"").replace(/;\\s*$/,"")); console.log("spec-studio.js valid");'`;
          host.innerHTML = `
            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">Theme &amp; Identity Customizer (<code>project.ui</code>)</h2>
                  <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted);">Customize colors, tint, default mode, and density per project.</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-copy-ui-json">Copy project.ui JSON</button>
                  <button class="btn btn-accent btn-sm" id="btn-save-ui-js">💾 Save spec-studio.js</button>
                </div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;" id="ui-presets">
                ${UI_PRESETS.map((p, idx) => `<button class="btn btn-sm" data-ui-preset="${idx}">${esc(p.name)}</button>`).join("")}
              </div>
              <div class="customizer-grid" style="margin-bottom:12px;">
                <div><div class="insp-lbl">Title</div><input id="ui-title" class="input" style="width:100%;" value="${esc(ui.title || d.project.name || "")}" /></div>
                <div><div class="insp-lbl">Browser Tab</div><input id="ui-tab" class="input" style="width:100%;" value="${esc(ui.browserTabTitle || "")}" /></div>
                <div><div class="insp-lbl">Badge</div><input id="ui-badge" class="input" style="width:100%;" maxlength="3" value="${esc(ui.badgeText || "")}" /></div>
                <div><div class="insp-lbl">Surface Tint</div><select id="ui-tint" class="select" style="width:100%;">${["neutral","warm","cool","obsidian"].map((v) => `<option value="${v}" ${(ui.surfaceTint || "neutral") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <div><div class="insp-lbl">Default Mode</div><select id="ui-mode" class="select" style="width:100%;">${["system","light","dark"].map((v) => `<option value="${v}" ${(ui.defaultMode || "system") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <div><div class="insp-lbl">Density</div><select id="ui-density" class="select" style="width:100%;">${["comfortable","compact"].map((v) => `<option value="${v}" ${(ui.density || "comfortable") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
                <div><div class="insp-lbl">Accent Color</div><input id="ui-accent" type="color" class="input" style="width:100%;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.accentColor || ui.headerAccent || "") ? (ui.accentColor || ui.headerAccent) : "#4f46e5")}" /></div>
                <div><div class="insp-lbl">Sidebar Color</div><div style="display:flex;gap:5px;"><input id="ui-sidebar" type="color" class="input" style="flex:1;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.sidebarColor || ui.headerColor || "") ? (ui.sidebarColor || ui.headerColor) : "#111827")}" /><button class="btn btn-sm" id="btn-sb-neutral">Neutral</button></div></div>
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
          $("ui-density").onchange = (e) => { state._densityTouched = false; setUiKey("density", e.target.value); };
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
        return `Read \`spec-studio.html\` (\`<script id="llm-install-instructions">\`) and follow \`## INSTALL\` completely for this repo: inspect active RFCs/open decisions, create \`spec-studio.js\`, patch \`AGENTS.md\`, validate JSON, and return a clickable \`file://\` link.`;
      }

      function buildRemixPrompt() {
        return [
          `Customize \`spec-studio.html\` directly (single-file Agent Slate, Spec v1.0).`,
          ``,
          `Rules:`,
          `1. Preserve the offline CSP (\`meta[http-equiv="Content-Security-Policy"]\`), \`#agent-slate-manifest\`, \`#llm-install-instructions\`, and the \`<!-- agent-slate:vendor:start -->\` zone (providing read-only global \`window.marked\`).`,
          `2. Make UI, styling, or behavior edits strictly inside the clearly marked HTML/CSS/JS zones (\`<!-- SLATE:BODY -->\`, \`/* SLATE:STYLE */\`, \`/* SLATE:APP */\`), keeping the \`window.__AGENT_SLATES__["spec-studio"]\` data contract intact so \`spec-studio.js\` stays compatible.`,
          `3. If editing inside a source-backed repo (\`src/spec-studio/\`), prefer editing those source files and running \`node scripts/pack-slate.mjs --slate spec-studio\` — otherwise edit \`spec-studio.html\` directly in-place and run \`node scripts/validate-slate.mjs spec-studio.html\`.`,
          ``,
          `Here is what I want to change:`
        ].join("\n");
      }

      function compilePrompt() {
        const d = state.data;
        const decs = d.decisions || [];
        const chosen = state.selected.size ? decs.filter((x) => state.selected.has(x.id)) : decs;
        const lines = [];

        if (state.promptMode === "chat-app") {
          lines.push(`# ${d.overview.specTitle || "Spec Studio"} — ChatGPT / Claude Desktop`, "");
          lines.push("Review my locked choices and open questions below. I am using a browser app without filesystem access.");
          lines.push("1. Give a brief plain-English critique or recommendation for any open decisions.");
          lines.push("2. End with ONE fenced `json` code block containing updated `decisions` (preserving `id`s) so I can click **Paste AI Reply**.");
          if (state.extraNote.trim()) lines.push("", "## Notes", state.extraNote.trim());
          lines.push("", "## Decisions (JSON)", "```json", JSON.stringify({ decisions: chosen }, null, 2), "```");
          return lines.join("\n");
        }

        if (state.promptMode === "compile-spec") {
          lines.push(`# Compile Locked Implementation Spec — ${d.overview.specTitle || d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Spec ledger: \`spec-studio.js\``, "");
          lines.push("## Instructions");
          lines.push("1. Use the locked decisions and human notes below as hard requirements (ask only about any remaining `open` items).");
          lines.push("2. Produce a clean, concrete implementation plan with exact file paths, schema/API contracts, and test verification steps.");
        } else if (state.promptMode === "grill-me") {
          lines.push(`# Adversarial /grill-me Review — ${d.overview.specTitle || d.project.name}`, "", "## Instructions");
          lines.push("Challenge every chosen option below: look for security holes, scaling cliffs, hidden migration costs, and missing edge cases. Update `risks[]` or propose better options in `spec-studio.js`.");
        } else if (state.promptMode === "swarm") {
          lines.push(`# Multi-Agent Swarm Execution — ${d.overview.specTitle || d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Protocol");
          lines.push("Partition the locked decisions below across non-overlapping repository/directory slices, verify every worker diff/test independently, and update `spec-studio.js`.");
        } else {
          lines.push(`# Single-Agent Implementation — ${d.overview.specTitle || d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Protocol");
          lines.push("Implement the locked decisions below in priority order, add focused tests, and mark `overview.status` / `decisions` updated in `spec-studio.js`.");
        }

        if (state.extraNote.trim()) lines.push("", "## Constraints from Owner", state.extraNote.trim());
        lines.push("", `## Decisions (${chosen.length})`);
        chosen.forEach((dec) => {
          const picked = (dec.options || []).find((o) => o.id === dec.chosenOptionId);
          lines.push("", `### ${dec.id} [${dec.area}]: ${dec.question}`);
          lines.push(`- **Status:** ${picked ? `LOCKED -> ${picked.id}: ${picked.title}` : "OPEN (needs recommendation/decision)"}`);
          if (picked) lines.push(`- **Choice Summary:** ${picked.summary}`);
          if (dec.humanNote) lines.push(`- **Owner Note:** ${dec.humanNote}`);
        });

        if (state.includeGuardrails) {
          const openRisks = (d.risks || []).filter((r) => r.status === "open");
          if (openRisks.length) {
            lines.push("", "## Open Risks to Mitigate");
            openRisks.forEach((r) => lines.push(`- **${r.id} [${r.severity}]:** ${r.title} — Mitigation: ${r.mitigation}`));
          }
          if ((d.guardrails || []).length) {
            lines.push("", "## Guardrails (Do Not Violate)");
            d.guardrails.forEach((g) => lines.push(`- **${g.id} [${g.area}]:** ${g.rule}`));
          }
        }
        return lines.join("\n");
      }

      function syncPromptOutput() {
        const text = compilePrompt();
        $("prompt-output").value = text;
        $("prompt-stats").textContent = `${state.selected.size ? state.selected.size + " queued" : "All decisions"} · ${text.length.toLocaleString()} chars`;
      }

      function renderSelectionUI() {
        const ids = Array.from(state.selected);
        $("studio-count").textContent = ids.length ? `${ids.length} queued` : "0";
        $("selection-bar").classList.toggle("visible", ids.length > 0 && !state.studioOpen);
        $("sel-summary").textContent = `${ids.length} queued`;
        $("sel-chips").innerHTML = ids.length
          ? ids.map((id) => `<span class="q-chip">${esc(id)} <button type="button" data-unqueue="${esc(id)}">×</button></span>`).join("")
          : `<span style="font-size:12px;color:var(--faint);">All decisions included by default, or check specific ones.</span>`;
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
          { label: "Action: Compile Implementation Spec", kind: "action", act: "compile" },
          { label: "Action: Paste AI Reply (ChatGPT / Claude)", kind: "action", act: "paste" },
          { label: "Action: Save spec-studio.js", kind: "action", act: "save" },
          { label: "Action: ✨ Remix with AI (Copy Direct-Edit Prompt)", kind: "action", act: "remix" },
          { label: "Action: Toggle Theme", kind: "action", act: "theme" },
          { label: "Action: Start Help Tour (?)", kind: "action", act: "tour" }
        ];
        (d.decisions || []).forEach((dec) => entries.push({ label: `${dec.id} — ${dec.question}`, kind: "decision", id: dec.id }));
        (d.risks || []).forEach((r) => entries.push({ label: `${r.id} — ${r.title}`, kind: "risk", id: r.id }));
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
        if (e.target.matches(".dec-chk")) { e.stopPropagation(); const id = e.target.dataset.id; if (e.target.checked) state.selected.add(id); else state.selected.delete(id); renderSelectionUI(); renderDecisionInspector(); return; }
        const focusRow = e.target.closest("[data-focus-dec]");
        if (focusRow && !e.target.closest("input, button")) { state.focusedId = focusRow.getAttribute("data-focus-dec"); document.querySelectorAll(".dec-row").forEach((r) => r.classList.toggle("focused", r === focusRow)); renderDecisionInspector(); return; }
        const pick = e.target.closest("[data-pick-opt]");
        if (pick) {
          const [decId, optId] = pick.getAttribute("data-pick-opt").split(":");
          const dec = (state.data.decisions || []).find((x) => x.id === decId);
          if (dec) {
            dec.chosenOptionId = dec.chosenOptionId === optId ? "" : optId;
            dec.status = dec.chosenOptionId ? "decided" : "open";
            markDirty(true); renderCounts(); renderDecisionRowsOnly(); renderDecisionInspector(); syncPromptOutput();
          }
          return;
        }
        const jumpDec = e.target.closest("[data-jump-dec]");
        if (jumpDec) { state.focusedId = jumpDec.getAttribute("data-jump-dec"); state.statusFilter = "all"; setTab("decisions"); return; }
        const tq = e.target.closest("[data-toggle-queue]");
        if (tq) { const id = tq.getAttribute("data-toggle-queue"); if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id); renderSelectionUI(); renderDecisionRowsOnly(); renderDecisionInspector(); return; }
        const unq = e.target.closest("[data-unqueue]");
        if (unq) { state.selected.delete(unq.getAttribute("data-unqueue")); renderSelectionUI(); renderDecisionRowsOnly(); renderDecisionInspector(); return; }
        const cmd = e.target.closest(".cmd-item");
        if (cmd) {
          $("cmd-modal").classList.remove("open");
          const kind = cmd.dataset.cmdKind;
          if (kind === "action") {
            if (cmd.dataset.cmdAct === "compile") { state.promptMode = "compile-spec"; openStudio(true); }
            else if (cmd.dataset.cmdAct === "paste") openPasteModal();
            else if (cmd.dataset.cmdAct === "save") saveSlateJs();
            else if (cmd.dataset.cmdAct === "remix") copyText(buildRemixPrompt(), "Remix prompt copied");
            else if (cmd.dataset.cmdAct === "theme") $("btn-theme").click();
            else if (cmd.dataset.cmdAct === "tour") startTour();
          } else if (kind === "decision") { state.focusedId = cmd.dataset.cmdId; state.statusFilter = "all"; setTab("decisions"); }
          else if (kind === "risk") setTab("risks");
        }
      });

      document.addEventListener("change", (e) => {
        if (e.target.matches("[data-risk-status]")) {
          const r = (state.data.risks || []).find((x) => x.id === e.target.getAttribute("data-risk-status"));
          if (r) { r.status = e.target.value; markDirty(true); }
        }
      });

      $("btn-theme").onclick = () => { const dark = document.documentElement.classList.toggle("dark"); try { localStorage.setItem(`agent-slate-theme:${SLATE_ID}`, dark ? "dark" : "light"); } catch {} applyBranding(dark ? "dark" : "light"); };
      $("btn-reload").onclick = () => { const s = document.createElement("script"); s.src = `./spec-studio.js?t=${Date.now()}`; s.onload = () => { loadInitialData(); renderAll(); toast("Reloaded"); }; s.onerror = () => toast("No ./spec-studio.js found (Demo)"); document.body.appendChild(s); };
      $("btn-save-js").onclick = saveSlateJs;
      $("btn-open-file").onclick = openSlateFile;
      $("btn-reset-draft").onclick = () => { clearBrowserDraft(); loadInitialData(); renderAll(); toast("Draft cleared"); };
      $("btn-copy-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      $("btn-export").onclick = () => { const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "spec-studio.json"; a.click(); URL.revokeObjectURL(a.href); };
      $("file-import").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => loadFileText(r.result, f.name, null); r.readAsText(f); e.target.value = ""; };

      $("btn-compile-spec").onclick = () => { state.promptMode = "compile-spec"; openStudio(true); };
      $("btn-toggle-studio").onclick = () => openStudio(!state.studioOpen);
      $("btn-open-studio-bar").onclick = () => openStudio(true);
      $("btn-close-studio").onclick = () => openStudio(false);
      $("studio-backdrop").onclick = (e) => { if (e.target === $("studio-backdrop")) openStudio(false); };
      $("btn-clear-sel").onclick = $("btn-drawer-clear").onclick = () => { state.selected.clear(); renderSelectionUI(); renderDecisionRowsOnly(); renderDecisionInspector(); };
      $("prompt-modes").onclick = (e) => { const b = e.target.closest("[data-mode]"); if (!b) return; state.promptMode = b.dataset.mode; $("prompt-modes").querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("active", x === b)); syncPromptOutput(); };
      $("chk-include-guardrails").onchange = (e) => { state.includeGuardrails = e.target.checked; syncPromptOutput(); };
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
        {
          title: "Welcome to Spec Studio",
          body: "An interactive visual /grill-me workspace for locking down architecture choices, non-goals, and risks before writing implementation code.",
          tip: "Works with coding agents and standalone ChatGPT / Claude Desktop (? replays tour).",
          target: null,
          studio: false
        },
        {
          title: "Decision Progress & Live Marked Spec Preview",
          body: "Track locked vs open decisions in Overview and inspect your live Compiled Spec rendered safely with Marked GFM (or switch to Raw Markdown).",
          tip: "Jump directly to unresolved decisions from any summary card.",
          tab: "overview",
          target: "#spec-markdown-panel",
          studio: false
        },
        {
          title: "Click Options to Lock Decisions",
          body: "Select any decision row to compare option pros/cons in the inspector and click an option to lock it in or toggle it back open.",
          tip: "Inline rationale notes auto-save as browser drafts.",
          tab: "decisions",
          target: "#dec-inspector-host",
          studio: false
        },
        {
          title: "Risks, Scope & Non-Goals",
          body: "Log open risks, mitigations, and explicit non-goals so your coding agent or LLM never expands scope without approval.",
          tip: "Update risk statuses directly from the dropdowns.",
          tab: "risks",
          target: "#main-host",
          studio: false
        },
        {
          title: "Compile Locked-In Spec",
          body: "Click Compile Spec (or open Prompt Studio in /grill-me, Chat App, Single, or Swarm mode) to output one prompt with all locked choices.",
          tip: "Use `/grill-me` mode to ask AI to interrogate your open decisions.",
          target: "#btn-compile-spec",
          studio: false
        },
        {
          title: "Paste AI Replies & Save (spec-studio.js)",
          body: "Paste a fenced JSON patch returned by ChatGPT or Claude Desktop to merge options/decisions by id, or save directly to spec-studio.js.",
          tip: "Press Done or Esc to finish this tour.",
          target: "#btn-paste-reply",
          studio: false
        }
      ];

      function initTourBadge() {
        let seen = false;
        try { seen = localStorage.getItem(TOUR_KEY) === "1"; } catch {}
        const dot = $("tour-dot");
        if (dot) dot.classList.toggle("seen", seen);
      }

      function positionTourCard(rect, hasSpot) {
        const card = $("tour-card");
        const cw = card.offsetWidth || 340;
        const ch = card.offsetHeight || 190;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let top, left;
        if (hasSpot) {
          const pad = 12;
          const below = vh - (rect.bottom + pad);
          const above = rect.top - pad;
          top = below >= ch || below >= above ? rect.bottom + pad : rect.top - ch - pad;
          left = rect.left;
        } else {
          top = Math.round((vh - ch) / 2);
          left = Math.round((vw - cw) / 2);
        }
        top = Math.max(12, Math.min(vh - ch - 12, top));
        left = Math.max(12, Math.min(vw - cw - 12, left));
        card.style.top = `${top}px`;
        card.style.left = `${left}px`;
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

        const backdrop = $("tour-backdrop");
        const spot = $("tour-spotlight");
        const card = $("tour-card");
        backdrop.classList.add("open");
        backdrop.classList.toggle("has-spot", hasSpot);

        if (hasSpot) {
          const pad = 4;
          spot.style.top = `${Math.max(2, rect.top - pad)}px`;
          spot.style.left = `${Math.max(2, rect.left - pad)}px`;
          spot.style.width = `${rect.width + pad * 2}px`;
          spot.style.height = `${rect.height + pad * 2}px`;
          spot.classList.add("open");
        } else {
          spot.classList.remove("open");
        }

        $("tour-step-lbl").textContent = `Step ${state.tourIdx + 1} of ${TOUR_STEPS.length}`;
        $("tour-title").textContent = step.title;
        $("tour-body").textContent = step.body;
        $("tour-tip").textContent = step.tip || "";
        $("tour-tip").style.display = step.tip ? "block" : "none";
        $("tour-dots").innerHTML = TOUR_STEPS.map((_, i) => `<span class="tour-pip ${i === state.tourIdx ? "active" : ""}"></span>`).join("");
        $("tour-prev").disabled = state.tourIdx === 0;
        $("tour-next").textContent = state.tourIdx === TOUR_STEPS.length - 1 ? "Done" : "Next";

        card.classList.add("open");
        positionTourCard(rect, hasSpot);
      }

      function startTour() {
        $("cmd-modal").classList.remove("open");
        $("paste-modal").classList.remove("open");
        state.tourOpen = true;
        state.tourIdx = 0;
        renderTourStep();
      }

      function endTour(markSeen) {
        state.tourOpen = false;
        $("tour-backdrop").classList.remove("open", "has-spot");
        $("tour-spotlight").classList.remove("open");
        $("tour-card").classList.remove("open");
        if (markSeen) {
          try { localStorage.setItem(TOUR_KEY, "1"); } catch {}
          initTourBadge();
        }
      }

      $("btn-start-tour").onclick = startTour;
      $("btn-banner-tour").onclick = startTour;
      $("tour-close").onclick = () => endTour(true);
      $("tour-skip").onclick = () => endTour(true);
      $("tour-backdrop").onclick = () => endTour(true);
      $("tour-prev").onclick = () => { if (state.tourIdx > 0) { state.tourIdx -= 1; renderTourStep(); } };
      $("tour-next").onclick = () => {
        if (state.tourIdx < TOUR_STEPS.length - 1) { state.tourIdx += 1; renderTourStep(); }
        else { endTour(true); toast("Tour complete — press ? anytime to replay"); }
      };
      window.addEventListener("resize", () => { if (state.tourOpen) renderTourStep(); });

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
