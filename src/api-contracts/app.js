    (function () {
      const MANIFEST = JSON.parse(document.getElementById("agent-slate-manifest").textContent);
      const SLATE_ID = MANIFEST.id;
      const DRAFT_KEY = `agent-slate-draft:${SLATE_ID}`;
      const TOUR_KEY = `agent-slate-tour-seen:${SLATE_ID}`;
      const SEEN_KEY = `agent-slate-seen:${SLATE_ID}`;
      const VALID_TABS = ["overview", "endpoints", "consumers", "breaking", "schema"];

      const DEMO_DATA = {
        schemaVersion: "1.0",
        project: {
          name: "PulsePay",
          subtitle: "Billing API, Webhooks & Event Bus · OpenAPI 3.1",
          ownerName: "Maya",
          workspaceRoot: "/Users/maya/code/pulsepay",
          updatedAt: "2026-12-01T11:30:00Z",
          updatedBy: "claude",
          ui: {
            accentColor: "#0f766e",
            sidebarColor: "#0e1d1d",
            surfaceTint: "cool",
            defaultMode: "light",
            density: "comfortable",
            title: "API Contracts",
            badgeText: "AC",
            browserTabTitle: "PulsePay · API Contracts",
            faviconColor: "#0f766e"
          }
        },
        endpoints: [
          {
            id: "EP-01",
            method: "POST",
            path: "/v2/invoices",
            kind: "REST",
            version: "v2.4",
            status: "sdk-drift",
            consumers: ["web-dashboard", "sdk-ts", "sdk-py", "billing-worker"],
            requestSchema: {
              customerId: "string (uuid)",
              currency: "string (ISO-4217)",
              idempotencyKey: "string (optional, max 64)",
              lineItems: [{ sku: "string", qty: "integer >= 1", unitAmountMinor: "integer" }]
            },
            responseSchema: {
              id: "string (inv_...)",
              status: "draft | open | paid | void",
              totalMinor: "integer",
              hostedUrl: "string (uri)"
            },
            diffNote: "Handler now accepts optional `idempotencyKey` and returns `hostedUrl`; `sdk-ts` v2.3.1 omits both fields.",
            humanNote: "Regenerate sdk-ts and sdk-py types before Friday release."
          },
          {
            id: "EP-02",
            method: "GET",
            path: "/v2/customers/{id}/balance",
            kind: "REST",
            version: "v2.2",
            status: "synced",
            consumers: ["web-dashboard", "sdk-ts", "ledger-cli"],
            requestSchema: {
              pathParams: { id: "string (cus_...)" },
              queryParams: { includePending: "boolean (default false)" }
            },
            responseSchema: {
              customerId: "string",
              availableMinor: "integer",
              pendingMinor: "integer",
              currency: "string"
            },
            diffNote: "OpenAPI spec, Fastify Zod validator, and sdk-ts match 100%.",
            humanNote: ""
          },
          {
            id: "EP-03",
            method: "PATCH",
            path: "/v2/subscriptions/{id}",
            kind: "REST",
            version: "v2.5",
            status: "breaking-pending",
            consumers: ["web-dashboard", "sdk-ts", "sdk-py", "mobile-ios"],
            requestSchema: {
              planId: "string",
              prorationBehavior: "create_prorations | none | always_invoice",
              cancelAtPeriodEnd: "boolean"
            },
            responseSchema: {
              id: "string (sub_...)",
              planId: "string",
              currentPeriodEnd: "string (RFC3339)",
              prorationMode: "string"
            },
            diffNote: "BREAKING: `prorate: boolean` replaced by enum `prorationBehavior`; `mobile-ios` still sends `prorate`.",
            humanNote: "Keep server adapter mapping `prorate: true` -> `create_prorations` until 2027-01-15."
          },
          {
            id: "EP-04",
            method: "DELETE",
            path: "/v2/api-keys/{keyId}",
            kind: "REST",
            version: "v2.0",
            status: "synced",
            consumers: ["web-dashboard", "admin-portal", "sdk-ts"],
            requestSchema: {
              pathParams: { keyId: "string (pk_...|sk_...)" },
              queryParams: { revokeImmediately: "boolean (default true)" }
            },
            responseSchema: {
              revoked: "boolean",
              revokedAt: "string (RFC3339)"
            },
            diffNote: "In sync across OpenAPI 3.1, controller tests, and admin-portal.",
            humanNote: ""
          },
          {
            id: "EP-05",
            method: "WEBHOOK",
            path: "invoice.payment_failed",
            kind: "Webhook",
            version: "2026-11-01",
            status: "breaking-pending",
            consumers: ["webhook-dispatcher", "sdk-ts", "partner-acme"],
            requestSchema: {
              eventId: "string (evt_...)",
              type: "invoice.payment_failed",
              apiVersion: "2026-11-01",
              data: { invoiceId: "string", attemptCount: "integer", failureCode: "card_declined | insufficient_funds | expired_card" }
            },
            responseSchema: {
              ackStatus: "2xx HTTP within 5000ms",
              signatureHeader: "X-Pulse-Signature: t=...,v1=..."
            },
            diffNote: "BREAKING: `data.reason` string split into structured `data.failureCode` enum; partner-acme has not migrated.",
            humanNote: "Send webhook deprecation notice to partner-acme technical contact."
          },
          {
            id: "EP-06",
            method: "WEBHOOK",
            path: "payout.settled",
            kind: "Webhook",
            version: "2026-10-15",
            status: "sdk-drift",
            consumers: ["webhook-dispatcher", "sdk-py", "accounting-sync"],
            requestSchema: {
              eventId: "string (evt_...)",
              type: "payout.settled",
              data: { payoutId: "string", netAmountMinor: "integer", feeMinor: "integer", settlementRef: "string" }
            },
            responseSchema: {
              ackStatus: "2xx HTTP within 5000ms",
              retryPolicy: "exponential backoff up to 72h"
            },
            diffNote: "Added `settlementRef` string in dispatcher payload; `sdk-py` webhook model missing field.",
            humanNote: ""
          },
          {
            id: "EP-07",
            method: "EVENT",
            path: "billing.ledger.entry.recorded",
            kind: "Event",
            version: "v1.3",
            status: "synced",
            consumers: ["ledger-worker", "analytics-etl", "audit-sink"],
            requestSchema: {
              topic: "billing.ledger.entry.recorded",
              key: "accountId (string)",
              payload: { entryId: "string", deltaMinor: "integer", accountId: "string", traceId: "string" }
            },
            responseSchema: {
              partitionStrategy: "hash(accountId)",
              retention: "30d compacted"
            },
            diffNote: "JSON Schema registry v1.3 matches Kafka producer & analytics-etl consumer.",
            humanNote: ""
          },
          {
            id: "EP-08",
            method: "EVENT",
            path: "usage.meter.aggregated",
            kind: "Event",
            version: "v1.4",
            status: "sdk-drift",
            consumers: ["billing-worker", "analytics-etl", "sdk-go"],
            requestSchema: {
              topic: "usage.meter.aggregated",
              key: "tenantId (string)",
              payload: { tenantId: "string", metric: "string", windowStart: "RFC3339", quantity: "number", unit: "requests | gb_sec" }
            },
            responseSchema: {
              partitionStrategy: "hash(tenantId)",
              idempotentConsumer: true
            },
            diffNote: "Producer added `unit` enum field; `sdk-go` event consumer struct defaults unit to empty.",
            humanNote: "Backfill unit='requests' when missing in billing-worker."
          }
        ],
        breakingLog: [
          {
            id: "BRK-01",
            endpointId: "EP-03",
            date: "2026-12-10",
            change: "Replace boolean `prorate` request field with explicit `prorationBehavior` enum.",
            migrationWindow: "2026-12-10 to 2027-01-15",
            notified: false
          },
          {
            id: "BRK-02",
            endpointId: "EP-05",
            date: "2026-12-18",
            change: "Split free-text `data.reason` into typed `data.failureCode` enum on `invoice.payment_failed`.",
            migrationWindow: "2026-12-18 to 2027-02-01",
            notified: false
          },
          {
            id: "BRK-03",
            endpointId: "EP-01",
            date: "2026-11-02",
            change: "Changed invoice `total` float dollars to integer `totalMinor` cents.",
            migrationWindow: "2026-10-01 to 2026-11-02 (Closed)",
            notified: true
          },
          {
            id: "BRK-04",
            endpointId: "EP-07",
            date: "2026-10-12",
            change: "Require `traceId` on `billing.ledger.entry.recorded` internal event envelope.",
            migrationWindow: "2026-09-15 to 2026-10-12 (Closed)",
            notified: true
          }
        ],
        guardrails: [
          {
            id: "GR-01",
            area: "OpenAPI Sync",
            rule: "Every REST route change must regenerate `openapi.yaml` and typed SDK packages in the same PR.",
            why: "Eliminates silent runtime mismatches between backend handlers and TypeScript/Python clients."
          },
          {
            id: "GR-02",
            area: "Deprecation Window",
            rule: "Breaking field removals or type changes require a minimum 30-day dual-read/dual-emit window and consumer notification.",
            why: "Gives mobile apps and external webhook partners safe rollout time without dropped payments."
          },
          {
            id: "GR-03",
            area: "Webhook Signatures",
            rule: "All Webhook contracts must preserve `X-Pulse-Signature` HMAC verification and idempotent `eventId` keys.",
            why: "Prevents replay attacks and duplicate invoice/payout side effects during retries."
          },
          {
            id: "GR-04",
            area: "Money Representation",
            rule: "All monetary amounts in REST, Webhook, and Event schemas must use integer minor units (`*Minor`) + ISO-4217 `currency`.",
            why: "Avoids floating-point rounding drift across billing workers and accounting exports."
          }
        ]
      };

      const UI_PRESETS = [
        { name: "Deep Teal (Default)", accentColor: "#0f766e", sidebarColor: "#0e1d1d", surfaceTint: "cool", defaultMode: "light" },
        { name: "Linear Indigo", accentColor: "#4f46e5", sidebarColor: "", surfaceTint: "neutral", defaultMode: "system" },
        { name: "Warm Paper", accentColor: "#c25934", sidebarColor: "", surfaceTint: "warm", defaultMode: "light" },
        { name: "Navy Classic", accentColor: "#2b50d8", sidebarColor: "#10203d", surfaceTint: "cool", defaultMode: "light" },
        { name: "Crimson Berry", accentColor: "#e11d48", sidebarColor: "#3b1024", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Obsidian Cyan", accentColor: "#0891b2", sidebarColor: "#090b10", surfaceTint: "obsidian", defaultMode: "dark" }
      ];

      const state = {
        data: null, isDemo: false, hasDraft: false, fileHandle: null, dirty: false,
        tab: "overview", statusFilter: "all", kindFilter: "all", search: "", focusedId: null, density: "comfortable",
        selected: new Set(), studioOpen: false, promptMode: "sync-contracts", includeGuardrails: true, extraNote: "", parsedPaste: null,
        canvasIsolatedKey: null, cyLayoutName: "breadthfirst",
        tourOpen: false, tourIdx: 0, changedMap: {}
      };

      let cyInstance = null;

      const $ = (id) => document.getElementById(id);
      function esc(v) { return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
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
        const isFull = Boolean(incoming.schemaVersion || (incoming.project && Array.isArray(incoming.endpoints)));
        let added = 0, updated = 0;
        if (isFull) {
          const prevUi = (cur.project && cur.project.ui) || {};
          const next = JSON.parse(JSON.stringify(incoming));
          next.project = next.project || {};
          if (!next.project.ui && Object.keys(prevUi).length) next.project.ui = prevUi;
          next.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
          return { nextData: next, summary: `Full replacement (${(next.endpoints || []).length} contracts)` };
        }
        if (incoming.project) { const prevUi = (cur.project && cur.project.ui) || {}; cur.project = Object.assign({}, cur.project || {}, incoming.project); if (!incoming.project.ui && Object.keys(prevUi).length) cur.project.ui = prevUi; }
        for (const key of ["endpoints", "breakingLog", "guardrails"]) {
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
      function computeRecordSnapshots(data) {
        const snap = {};
        if (!data || typeof data !== "object") return snap;
        (data.endpoints || []).forEach((ep) => {
          if (ep && ep.id) snap[ep.id] = JSON.stringify({ method: ep.method, path: ep.path, status: ep.status, breaking: ep.breaking, consumers: ep.consumers, specVersion: ep.version, drift: ep.drift });
        });
        (data.breakingLog || []).forEach((b) => {
          if (b && b.id) snap[b.id] = JSON.stringify({ title: b.title, severity: b.severity, date: b.sunsetDate, notified: b.notified, affectedConsumers: b.affectedConsumers });
        });
        return snap;
      }

      function refreshSessionDiff() {
        const curr = computeRecordSnapshots(state.data);
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem(SEEN_KEY) || "null"); } catch {}
        if (!prev || typeof prev !== "object") {
          try { localStorage.setItem(SEEN_KEY, JSON.stringify(curr)); } catch {}
          state.changedMap = {};
          return;
        }
        const changed = {};
        Object.keys(curr).forEach((id) => {
          if (!(id in prev)) changed[id] = "new";
          else if (prev[id] !== curr[id]) changed[id] = "updated";
        });
        state.changedMap = changed;
      }

      function markAllChangesSeen() {
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(computeRecordSnapshots(state.data))); } catch {}
        state.changedMap = {};
        renderSessionDiffBar();
        if (state.tab === "endpoints") renderEndpointRowsOnly();
        toast("Marked all changes as seen");
      }

      function renderSessionDiffBar() {
        const bar = $("session-diff-bar");
        const txt = $("session-diff-text");
        if (!bar || !txt) return;
        const vals = Object.values(state.changedMap || {});
        if (!vals.length) { bar.style.display = "none"; return; }
        const nNew = vals.filter((v) => v === "new").length;
        const nUpd = vals.filter((v) => v === "updated").length;
        const parts = [];
        if (nNew) parts.push(`${nNew} new`);
        if (nUpd) parts.push(`${nUpd} updated`);
        txt.innerHTML = `✦ <strong>Changes since your last visit:</strong> ${esc(parts.join(" · "))}`;
        bar.style.display = "flex";
        const btn = $("btn-mark-diff-seen");
        if (btn) btn.onclick = markAllChangesSeen;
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
        refreshSessionDiff();
      }

      function hexToRgb(hex) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || "").trim()); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null; }
      function hexLuminance(hex) { const rgb = hexToRgb(hex); if (!rgb) return null; const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
      function updateFavicon(text, bg) {
        const label = (text || "AC").slice(0, 3).toUpperCase(); const fs = label.length === 1 ? 34 : label.length === 2 ? 26 : 20;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg || "#0f766e"}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="${fs}">${esc(label)}</text></svg>`;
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
        const badge = (ui.badgeText || "AC").slice(0, 3).toUpperCase();
        $("hdr-mark").textContent = badge;
        $("hdr-title").textContent = ui.title || proj.name || MANIFEST.name;
        $("hdr-ver").textContent = state.isDemo ? `demo · v${MANIFEST.version}` : `${MANIFEST.id} · v${MANIFEST.version}`;
        $("hdr-sub").textContent = `${proj.subtitle || MANIFEST.description}`;
        $("hdr-mode-pill").innerHTML = state.isDemo ? '<span class="dot dot-amber"></span> Demo Preview' : '<span class="dot dot-green"></span> Live';
        document.title = ui.browserTabTitle || `${ui.title || proj.name || "Project"} · API Contracts`;
        updateFavicon(badge, ui.faviconColor || accent || "#0f766e");
        if (cyInstance) {
          try { cyInstance.style(buildCyStylesheet(readCanvasTheme())); } catch {}
        }
      }

      function statusMeta(st) {
        if (st === "synced") return { label: "Synced", dot: "dot-green", pill: "pill-green" };
        if (st === "breaking-pending") return { label: "Breaking Pending", dot: "dot-red", pill: "pill-red" };
        return { label: "SDK Drift", dot: "dot-amber", pill: "pill-amber" };
      }

      function formatSchemaBlock(val) {
        if (typeof val === "string") return val;
        return JSON.stringify(val || {}, null, 2);
      }

      function aggregateConsumers() {
        const map = new Map();
        (state.data.endpoints || []).forEach((ep) => {
          (ep.consumers || []).forEach((name) => {
            if (!map.has(name)) map.set(name, { name, endpoints: [], driftCount: 0, breakingCount: 0 });
            const entry = map.get(name);
            entry.endpoints.push(ep);
            if (ep.status === "sdk-drift") entry.driftCount++;
            if (ep.status === "breaking-pending") entry.breakingCount++;
          });
        });
        return Array.from(map.values()).sort((a, b) => (b.breakingCount + b.driftCount) - (a.breakingCount + a.driftCount) || a.name.localeCompare(b.name));
      }

      function renderCounts() {
        const d = state.data;
        const eps = d.endpoints || [];
        const driftCount = eps.filter((x) => x.status !== "synced").length;
        const epEl = $("cnt-endpoints");
        epEl.textContent = driftCount ? `${driftCount} drift` : String(eps.length);
        epEl.className = "nav-count" + (driftCount ? " nav-alert" : "");

        $("cnt-consumers").textContent = String(aggregateConsumers().length);

        const unnotified = (d.breakingLog || []).filter((b) => !b.notified).length;
        const brEl = $("cnt-breaking");
        brEl.textContent = unnotified ? `${unnotified} open` : String((d.breakingLog || []).length);
        brEl.className = "nav-count" + (unnotified ? " nav-alert" : "");

        document.querySelectorAll(".nav-btn[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));
      }

      function setTab(tab) {
        if (!VALID_TABS.includes(tab)) tab = "overview";
        if (state.tab === "consumers" && tab !== "consumers") stopContractLoop();
        state.tab = tab;
        renderCounts();
        renderMain();
      }

      function getFilteredEndpoints() {
        return (state.data.endpoints || []).filter((ep) => {
          if (state.statusFilter !== "all" && ep.status !== state.statusFilter) return false;
          if (state.kindFilter !== "all" && ep.kind !== state.kindFilter) return false;
          if (state.search.trim()) {
            const q = state.search.trim().toLowerCase();
            const hay = [ep.id, ep.method, ep.path, ep.kind, ep.version, ep.diffNote, ep.humanNote, (ep.consumers || []).join(" ")].join(" ").toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      }

      function renderEndpointRowsOnly() {
        const host = $("ep-rows-host");
        if (!host) return;
        host.className = "rows-host " + (state.density === "compact" ? "compact" : "");
        const items = getFilteredEndpoints();
        if (!items.length) { host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--faint);">No contracts match current filter.</div>`; return; }
        if (!state.focusedId || !items.some((x) => x.id === state.focusedId)) state.focusedId = items[0].id;
        host.innerHTML = items.map((ep) => {
          const meta = statusMeta(ep.status);
          const diffState = (state.changedMap || {})[ep.id];
          const diffBadge = diffState ? `<span class="pill ${diffState === "new" ? "pill-green" : "pill-accent"}" style="font-size:10px;padding:1px 6px;">✦ ${diffState === "new" ? "New" : "Updated"}</span>` : "";
          return `
            <div class="ep-row ${state.focusedId === ep.id ? "focused" : ""}" data-focus-ep="${esc(ep.id)}">
              <input type="checkbox" class="chk ep-chk" data-id="${esc(ep.id)}" ${state.selected.has(ep.id) ? "checked" : ""} />
              <span class="dot ${meta.dot}"></span>
              <span class="pill pill-mono" style="justify-content:center;">${esc(ep.method)}</span>
              <div style="min-width:0;">
                <div style="font-family:var(--font-mono);font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ep.path)}</div>
                <div style="font-size:11.5px;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ep.id)} · ${esc(ep.kind)} · ${esc(ep.version)} · ${(ep.consumers || []).length} consumers</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">${diffBadge}<span class="pill ${meta.pill}">${esc(meta.label)}</span></div>
            </div>
          `;
        }).join("");
      }

      function renderEndpointInspector() {
        const host = $("api-inspector-host");
        if (!host) return;
        const ep = (state.data.endpoints || []).find((x) => x.id === state.focusedId) || (state.data.endpoints || [])[0];
        if (!ep) { host.innerHTML = `<div style="color:var(--faint);">Select a contract to inspect schemas and drift.</div>`; return; }
        const queued = state.selected.has(ep.id);
        const meta = statusMeta(ep.status);
        const relBreaking = (state.data.breakingLog || []).filter((b) => b.endpointId === ep.id);
        host.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="pill pill-mono">${esc(ep.id)}</span>
              <span class="pill pill-accent">${esc(ep.kind)}</span>
              <span class="pill pill-mono">${esc(ep.version)}</span>
            </div>
            <button class="btn btn-sm ${queued ? "btn-accent" : ""}" data-toggle-queue="${esc(ep.id)}">${queued ? "✓ Queued" : "+ Queue"}</button>
          </div>

          <div style="display:flex;align-items:center;gap:8px;margin-top:12px;">
            <span class="pill pill-mono" style="font-weight:700;">${esc(ep.method)}</span>
            <h2 style="margin:0;font-size:14.5px;font-family:var(--font-mono);word-break:break-all;">${esc(ep.path)}</h2>
          </div>

          <div class="insp-block">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <div class="insp-lbl" style="margin:0;">Sync Status</div>
              <select id="ep-status-select" class="select" data-ep-status="${esc(ep.id)}">
                ${[["synced","Synced"],["sdk-drift","SDK Drift"],["breaking-pending","Breaking Pending"]].map(([k,l]) => `<option value="${k}" ${ep.status === k ? "selected" : ""}>${l}</option>`).join("")}
              </select>
            </div>
            <div style="margin-top:8px;padding:9px 11px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);border-left:3px solid ${ep.status === "synced" ? "var(--green)" : ep.status === "breaking-pending" ? "var(--red)" : "var(--amber)"};">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--faint);margin-bottom:2px;">Diff / Drift Note · <span class="${meta.pill}" style="padding:0 5px;border-radius:4px;">${esc(meta.label)}</span></div>
              <div style="font-size:12.5px;color:var(--text);">${esc(ep.diffNote || "No drift recorded.")}</div>
            </div>
          </div>

          <div class="insp-block">
            <div class="insp-lbl">Downstream Consumers (${(ep.consumers || []).length})</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${(ep.consumers || []).map((c) => `<span class="pill pill-mono">${esc(c)}</span>`).join("") || `<span style="color:var(--faint);font-size:12px;">No declared consumers</span>`}
            </div>
          </div>

          <div class="insp-block">
            <div class="insp-lbl">Request / Payload Schema</div>
            <pre class="code-box">${esc(formatSchemaBlock(ep.requestSchema))}</pre>
          </div>

          <div class="insp-block">
            <div class="insp-lbl">Response / Delivery Contract</div>
            <pre class="code-box">${esc(formatSchemaBlock(ep.responseSchema))}</pre>
          </div>

          ${relBreaking.length ? `
            <div class="insp-block">
              <div class="insp-lbl">Linked Breaking Changes (${relBreaking.length})</div>
              <div style="display:grid;gap:6px;">
                ${relBreaking.map((b) => `
                  <div style="padding:8px 10px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);font-size:12px;">
                    <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
                      <strong>${esc(b.id)} · ${esc(b.date)}</strong>
                      <span class="pill ${b.notified ? "pill-green" : "pill-amber"}">${b.notified ? "Notified" : "Unnotified"}</span>
                    </div>
                    <div style="color:var(--muted);">${esc(b.change)}</div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}

          <div class="insp-block">
            <div class="insp-lbl">Human Note / Migration Constraint (auto-saved)</div>
            <textarea id="ep-human-note" class="textarea" style="width:100%;min-height:66px;" placeholder="Add migration constraint, rollout note, or owner action…">${esc(ep.humanNote || "")}</textarea>
          </div>
        `;
        $("ep-human-note").oninput = (e) => { ep.humanNote = e.target.value; markDirty(true); syncPromptOutput(); };
      }

      function stopContractLoop() {
        if (cyInstance) {
          try { cyInstance.destroy(); } catch {}
          cyInstance = null;
        }
      }

      function readCanvasTheme() {
        const cs = getComputedStyle(document.documentElement);
        const get = (k, fb) => (cs.getPropertyValue(k) || "").trim() || fb;
        return {
          isDark: document.documentElement.classList.contains("dark"),
          bg: get("--bg", "#f8f9fb"),
          surface: get("--surface", "#ffffff"),
          surface2: get("--surface-2", "#f3f4f7"),
          border: get("--border", "#e5e7eb"),
          borderStrong: get("--border-strong", "#d1d5db"),
          text: get("--text", "#111827"),
          muted: get("--muted", "#4b5563"),
          faint: get("--faint", "#6b7280"),
          accent: get("--accent", "#0f766e"),
          green: get("--green", "#16a34a"),
          amber: get("--amber", "#d97706"),
          red: get("--red", "#dc2626")
        };
      }

      function getContractProducers(eps) {
        const base = ["REST", "Webhook", "Event"];
        const extras = [];
        for (const ep of eps) {
          const k = ep.kind || "REST";
          if (!base.includes(k) && !extras.includes(k)) extras.push(k);
        }
        return base.concat(extras).map((kind) => {
          const list = eps.filter((x) => (x.kind || "REST") === kind);
          const breaking = list.filter((x) => x.status === "breaking-pending").length;
          const drift = list.filter((x) => x.status === "sdk-drift").length;
          const synced = list.filter((x) => x.status === "synced").length;
          const cSet = new Set();
          list.forEach((x) => (x.consumers || []).forEach((c) => cSet.add(c)));
          const status = breaking ? "breaking-pending" : drift ? "sdk-drift" : "synced";
          return { kind, endpoints: list, breakingCount: breaking, driftCount: drift, syncedCount: synced, consumers: Array.from(cSet), status };
        });
      }

      function statusColorFromTheme(status, th) {
        if (status === "breaking-pending") return th.red;
        if (status === "sdk-drift") return th.amber;
        return th.green;
      }

      function getContractIsolation(key) {
        const eps = state.data.endpoints || [];
        if (!key) {
          const driftedIds = eps.filter((x) => x.status !== "synced").map((x) => x.id);
          return { isolated: false, activeKey: null, nodeMeta: null, impactedEpIds: driftedIds, connectedEpIds: eps.map((x) => x.id) };
        }
        let connectedEps = [];
        let nodeMeta = null;
        if (key.startsWith("prod:")) {
          const kind = key.slice(5);
          connectedEps = eps.filter((ep) => (ep.kind || "REST") === kind);
          if (connectedEps.length) nodeMeta = { kind: "producer", id: kind, label: kind };
        } else if (key.startsWith("ep:")) {
          const epId = key.slice(3);
          const ep = eps.find((x) => x.id === epId);
          if (ep) {
            connectedEps = [ep];
            nodeMeta = { kind: "endpoint", id: ep.id, label: ep.path };
          }
        } else if (key.startsWith("cons:")) {
          const cName = key.slice(5);
          connectedEps = eps.filter((ep) => (ep.consumers || []).includes(cName));
          if (connectedEps.length) nodeMeta = { kind: "consumer", id: cName, label: cName };
        }
        const drifted = connectedEps.filter((x) => x.status !== "synced").map((x) => x.id);
        const connectedIds = connectedEps.map((x) => x.id);
        const impactedEpIds = key.startsWith("ep:") ? connectedIds : (drifted.length ? drifted : connectedIds);
        return { isolated: !!nodeMeta, activeKey: nodeMeta ? key : null, nodeMeta, impactedEpIds, connectedEpIds: connectedIds };
      }

      function buildCyStylesheet(th) {
        return [
          {
            selector: "node",
            style: {
              "label": "data(label)",
              "shape": "round-rectangle",
              "width": "label",
              "height": 34,
              "padding": "11px",
              "text-valign": "center",
              "text-halign": "center",
              "font-family": "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
              "font-size": 11.5,
              "font-weight": 600,
              "color": th.text,
              "background-color": th.surface2,
              "border-width": 2,
              "border-color": "data(statusColor)",
              "transition-property": "opacity, border-width, border-color",
              "transition-duration": "140ms"
            }
          },
          {
            selector: 'node[kind = "producer"]',
            style: {
              "shape": "cut-rectangle",
              "font-weight": 700,
              "font-size": 12
            }
          },
          {
            selector: 'node[kind = "endpoint"]',
            style: {
              "font-family": "ui-monospace, SFMono-Regular, Menlo, monospace",
              "font-size": 11
            }
          },
          {
            selector: 'node[kind = "consumer"]',
            style: {
              "shape": "round-tag"
            }
          },
          {
            selector: "node.cy-queued",
            style: {
              "border-width": 3,
              "border-style": "dashed",
              "border-color": th.accent
            }
          },
          {
            selector: "node.cy-isolated",
            style: {
              "border-width": 3.5,
              "border-color": th.accent,
              "background-color": th.surface
            }
          },
          {
            selector: "edge",
            style: {
              "curve-style": "bezier",
              "target-arrow-shape": "triangle",
              "width": 2,
              "line-color": "data(statusColor)",
              "target-arrow-color": "data(statusColor)",
              "label": "data(label)",
              "font-size": 9.5,
              "font-family": "ui-monospace, SFMono-Regular, Menlo, monospace",
              "color": th.muted,
              "text-background-color": th.surface,
              "text-background-opacity": 0.9,
              "text-background-padding": "2px",
              "line-style": "data(lineStyle)",
              "transition-property": "opacity, width",
              "transition-duration": "140ms"
            }
          },
          {
            selector: ".cy-dim",
            style: {
              "opacity": 0.18
            }
          }
        ];
      }

      function buildCyElements(th) {
        const eps = state.data.endpoints || [];
        const producers = getContractProducers(eps);
        const consumers = aggregateConsumers();
        const elements = [];

        for (const p of producers) {
          if (!p.endpoints.length) continue;
          elements.push({
            data: {
              id: `prod:${p.kind}`,
              kind: "producer",
              label: `${p.kind} (${p.endpoints.length})`,
              status: p.status,
              statusColor: statusColorFromTheme(p.status, th)
            }
          });
        }

        for (const ep of eps) {
          const id = `ep:${ep.id}`;
          elements.push({
            data: {
              id,
              kind: "endpoint",
              epId: ep.id,
              label: `${ep.method} ${ep.path}`,
              status: ep.status,
              statusColor: statusColorFromTheme(ep.status, th)
            },
            classes: state.selected.has(ep.id) ? "cy-queued" : ""
          });
          elements.push({
            data: {
              id: `pe:${ep.kind}:${ep.id}`,
              source: `prod:${ep.kind || "REST"}`,
              target: id,
              label: ep.version || "",
              status: ep.status,
              statusColor: statusColorFromTheme(ep.status, th),
              lineStyle: ep.status === "sdk-drift" ? "dashed" : "solid"
            }
          });
        }

        for (const c of consumers) {
          const st = c.breakingCount ? "breaking-pending" : c.driftCount ? "sdk-drift" : "synced";
          elements.push({
            data: {
              id: `cons:${c.name}`,
              kind: "consumer",
              label: `${c.name}`,
              status: st,
              statusColor: statusColorFromTheme(st, th)
            }
          });
        }

        for (const ep of eps) {
          for (const cName of (ep.consumers || [])) {
            elements.push({
              data: {
                id: `ec:${ep.id}:${cName}`,
                source: `ep:${ep.id}`,
                target: `cons:${cName}`,
                label: ep.status === "synced" ? "" : ep.status,
                status: ep.status,
                statusColor: statusColorFromTheme(ep.status, th),
                lineStyle: ep.status === "sdk-drift" ? "dashed" : "solid"
              }
            });
          }
        }
        return elements;
      }

      function applyCyHighlight() {
        if (!cyInstance) return;
        cyInstance.elements().removeClass("cy-dim cy-isolated cy-queued");
        for (const ep of (state.data.endpoints || [])) {
          if (state.selected.has(ep.id)) cyInstance.getElementById(`ep:${ep.id}`).addClass("cy-queued");
        }
        if (state.canvasIsolatedKey) {
          const target = cyInstance.getElementById(state.canvasIsolatedKey);
          if (target && target.length) {
            const chain = target.union(target.predecessors()).union(target.successors());
            cyInstance.elements().difference(chain).addClass("cy-dim");
            target.addClass("cy-isolated");
          }
        }
      }

      function runCyLayout(name) {
        if (!cyInstance) return;
        const n = name || state.cyLayoutName || "breadthfirst";
        state.cyLayoutName = n;
        const opts = n === "breadthfirst"
          ? { name: "breadthfirst", directed: true, padding: 28, spacingFactor: 1.25, animate: true, animationDuration: 260 }
          : n === "concentric"
            ? { name: "concentric", padding: 28, minNodeSpacing: 44, animate: true, animationDuration: 260 }
            : n === "cose"
              ? { name: "cose", padding: 28, nodeRepulsion: 6500, animate: true, animationDuration: 300 }
              : { name: "circle", padding: 28, animate: true, animationDuration: 260 };
        cyInstance.layout(opts).run();
      }

      function renderContractCanvas() {
        applyCyHighlight();
        updateCanvasStatusBar();
      }

      function updateCanvasStatusBar() {
        const infoEl = $("canvas-isolation-info");
        const clearBtn = $("btn-clear-isolation");
        const inspBtn = $("btn-inspect-isolated");
        const queueBtn = $("btn-queue-impacted");
        if (!infoEl || !queueBtn) return;

        const iso = getContractIsolation(state.canvasIsolatedKey);
        const count = iso.impactedEpIds.length;
        if (iso.isolated && iso.nodeMeta) {
          const nm = iso.nodeMeta;
          const role = nm.kind === "producer" ? `${nm.label} producer` : nm.kind === "endpoint" ? `${nm.id} (${nm.label})` : `Consumer ${nm.label}`;
          infoEl.innerHTML = `<span class="pill pill-accent">Isolated Blast Radius</span> <strong>${esc(role)}</strong> · ${iso.connectedEpIds.length} connected contract${iso.connectedEpIds.length === 1 ? "" : "s"}`;
          if (clearBtn) clearBtn.style.display = "inline-flex";
          if (inspBtn) {
            inspBtn.style.display = nm.kind === "endpoint" ? "inline-flex" : "none";
            inspBtn.setAttribute("data-jump-ep", nm.kind === "endpoint" ? nm.id : "");
          }
          queueBtn.textContent = `Queue Impacted Endpoints (${count})`;
        } else {
          infoEl.innerHTML = `Powered by Cytoscape.js · Drag nodes, scroll to zoom, or click any Producer, Endpoint, or Consumer to isolate its blast radius.`;
          if (clearBtn) clearBtn.style.display = "none";
          if (inspBtn) inspBtn.style.display = "none";
          queueBtn.textContent = `Queue Impacted Endpoints (${count})`;
        }
        queueBtn.disabled = count === 0;
      }

      function initContractCanvas() {
        stopContractLoop();
        const container = $("cy-graph");
        if (!container || !window.cytoscape) return;
        const th = readCanvasTheme();
        cyInstance = window.cytoscape({
          container,
          elements: buildCyElements(th),
          style: buildCyStylesheet(th),
          wheelSensitivity: 0.25,
          minZoom: 0.35,
          maxZoom: 2.5
        });

        cyInstance.on("tap", "node", (evt) => {
          const n = evt.target;
          const id = n.id();
          state.canvasIsolatedKey = state.canvasIsolatedKey === id ? null : id;
          if (n.data("kind") === "endpoint" && n.data("epId")) {
            state.focusedId = n.data("epId");
          }
          renderContractCanvas();
        });

        cyInstance.on("tap", (evt) => {
          if (evt.target === cyInstance && state.canvasIsolatedKey) {
            state.canvasIsolatedKey = null;
            renderContractCanvas();
          }
        });

        runCyLayout(state.cyLayoutName);
        renderContractCanvas();
      }

      function renderMain() {
        const d = state.data;
        const host = $("main-host");
        if (state.tab !== "consumers") stopContractLoop();
        host.classList.toggle("full-bleed", state.tab === "endpoints");
        const eps = d.endpoints || [];
        const breakingLog = d.breakingLog || [];
        const consumers = aggregateConsumers();
        const driftOnly = eps.filter((x) => x.status === "sdk-drift").length;
        const breakingPending = eps.filter((x) => x.status === "breaking-pending").length;
        const driftTotal = driftOnly + breakingPending;
        const unnotifiedCount = breakingLog.filter((b) => !b.notified).length;
        const restCount = eps.filter((x) => x.kind === "REST").length;
        const webhookCount = eps.filter((x) => x.kind === "Webhook").length;
        const eventCount = eps.filter((x) => x.kind === "Event").length;

        if (state.tab === "overview") {
          $("view-title").textContent = "Overview";
          const drifted = eps.filter((x) => x.status !== "synced");
          const unnotified = breakingLog.filter((b) => !b.notified);
          const totalLinks = eps.reduce((acc, ep) => acc + (ep.consumers || []).length, 0);
          const breakingLinks = eps.filter((ep) => ep.status === "breaking-pending").reduce((acc, ep) => acc + (ep.consumers || []).length, 0);
          const driftLinks = eps.filter((ep) => ep.status === "sdk-drift").reduce((acc, ep) => acc + (ep.consumers || []).length, 0);
          host.innerHTML = `
            <div class="metric-strip">
              <div class="metric-cell"><div class="metric-lbl">Total Contracts</div><div class="metric-val" style="color:var(--accent);">${eps.length}</div><div class="metric-sub">${restCount} REST · ${webhookCount} Webhook · ${eventCount} Event</div></div>
              <div class="metric-cell"><div class="metric-lbl">OpenAPI / SDK Drift Flags</div><div class="metric-val" style="color:${driftTotal ? "var(--amber)" : "var(--green)"};">${driftTotal}</div><div class="metric-sub">${driftOnly} sdk-drift · ${breakingPending} breaking-pending</div></div>
              <div class="metric-cell"><div class="metric-lbl">Breaking Changes Unnotified</div><div class="metric-val" style="color:${unnotifiedCount ? "var(--red)" : "var(--green)"};">${unnotifiedCount}</div><div class="metric-sub">Of ${breakingLog.length} logged changes</div></div>
              <div class="metric-cell"><div class="metric-lbl">Blast-Radius Paths</div><div class="metric-val">${totalLinks}</div><div class="metric-sub">${consumers.length} consumers · ${breakingLinks} crimson · ${driftLinks} amber</div></div>
            </div>

            <div class="panel panel-pad" style="margin-bottom:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">OpenAPI, Webhook &amp; Event Drift Alerts (${drifted.length})</h2>
                  <div style="font-size:12.5px;color:var(--muted);">Contracts where server handlers, schemas, or generated SDK clients are out of sync.</div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-ov-endpoints">Explore All Contracts →</button>
                  <button class="btn btn-accent btn-sm" id="btn-ov-sync">✦ Sync OpenAPI &amp; SDKs</button>
                </div>
              </div>
              <div style="display:grid;gap:8px;">
                ${drifted.map((ep) => {
                  const meta = statusMeta(ep.status);
                  const queued = state.selected.has(ep.id);
                  return `
                    <div style="padding:10px 12px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);border-left:3px solid ${ep.status === "breaking-pending" ? "var(--red)" : "var(--amber)"};display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap;">
                      <div style="min-width:0;flex:1;">
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                          <span class="pill pill-mono">${esc(ep.id)}</span>
                          <span class="pill pill-mono">${esc(ep.method)}</span>
                          <code style="font-weight:650;font-size:12.5px;">${esc(ep.path)}</code>
                          <span class="pill ${meta.pill}">${esc(meta.label)}</span>
                        </div>
                        <div style="font-size:12.5px;color:var(--muted);">${esc(ep.diffNote)}</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-shrink:0;">
                        <button class="btn btn-sm ${queued ? "btn-accent" : ""}" data-toggle-queue="${esc(ep.id)}">${queued ? "✓ Queued" : "+ Queue"}</button>
                        <button class="btn btn-sm" data-jump-ep="${esc(ep.id)}">Inspect →</button>
                      </div>
                    </div>
                  `;
                }).join("") || `<div style="color:var(--green);font-weight:500;">All ${eps.length} contracts are currently synced!</div>`}
              </div>
            </div>

            <div class="grid-2">
              <div class="panel panel-pad">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);">Unnotified Breaking Changes (${unnotified.length})</div>
                  <button class="btn btn-sm" id="btn-ov-breaking">Open Breaking Log →</button>
                </div>
                <div style="display:grid;gap:8px;">
                  ${unnotified.map((b) => `
                    <div style="padding:9px 11px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);">
                      <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                        <strong>${esc(b.id)} · ${esc(b.endpointId)}</strong>
                        <span class="pill pill-red">${esc(b.date)}</span>
                      </div>
                      <div style="font-size:12.5px;color:var(--muted);margin-bottom:4px;">${esc(b.change)}</div>
                      <div style="font-size:11.5px;color:var(--faint);">Window: ${esc(b.migrationWindow)}</div>
                    </div>
                  `).join("") || `<div style="color:var(--green);">All breaking changes have consumer notifications sent.</div>`}
                </div>
              </div>

              <div class="panel panel-pad">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);">Blast-Radius Summary &amp; Consumers</div>
                  <button class="btn btn-sm" id="btn-ov-consumers">Blast-Radius Graph →</button>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
                  <span class="pill pill-red">${breakingLinks} breaking paths</span>
                  <span class="pill pill-amber">${driftLinks} drift paths</span>
                  <span class="pill pill-green">${totalLinks - breakingLinks - driftLinks} synced paths</span>
                </div>
                <div style="display:grid;gap:7px;">
                  ${consumers.slice(0, 5).map((c) => `
                    <div style="padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div>
                        <code style="font-weight:650;">${esc(c.name)}</code>
                        <div style="font-size:11.5px;color:var(--faint);">${c.endpoints.length} subscribed contracts</div>
                      </div>
                      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                        ${c.breakingCount ? `<span class="pill pill-red">${c.breakingCount} breaking</span>` : ""}
                        ${c.driftCount ? `<span class="pill pill-amber">${c.driftCount} drift</span>` : ""}
                        ${!c.breakingCount && !c.driftCount ? `<span class="pill pill-green">Synced</span>` : ""}
                        <button class="btn btn-sm" data-isolate-consumer="${esc(c.name)}" title="Isolate consumer on 2D blast-radius graph">Isolate →</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              </div>
            </div>
          `;
          $("btn-ov-endpoints").onclick = () => setTab("endpoints");
          $("btn-ov-sync").onclick = () => { state.promptMode = "sync-contracts"; openStudio(true); };
          $("btn-ov-breaking").onclick = () => setTab("breaking");
          $("btn-ov-consumers").onclick = () => setTab("consumers");
        } else if (state.tab === "endpoints") {
          $("view-title").textContent = "Endpoints & Events";
          host.innerHTML = `
            <div class="split-layout">
              <div class="split-master">
                <div class="status-tabs" id="ep-status-pills">
                  ${[["all","All"],["synced","Synced"],["sdk-drift","SDK Drift"],["breaking-pending","Breaking Pending"]].map(([k,l]) => `<button class="seg-tab ${state.statusFilter === k ? "active" : ""}" data-status="${k}">${l}</button>`).join("")}
                </div>
                <div class="filter-strip">
                  <div style="display:flex;gap:4px;" id="ep-kind-pills">
                    ${[["all","All Kinds"],["REST","REST"],["Webhook","Webhook"],["Event","Event"]].map(([k,l]) => `<button class="seg-tab ${state.kindFilter === k ? "active" : ""}" data-kind="${k}">${l}</button>`).join("")}
                  </div>
                  <input id="ep-search" class="input" style="flex:1;min-width:170px;" placeholder="Filter path, consumer, diff…" value="${esc(state.search)}" />
                  <button class="btn btn-sm" id="btn-density">Density: ${state.density === "compact" ? "Compact" : "Comfortable"}</button>
                </div>
                <div class="rows-host" id="ep-rows-host"></div>
              </div>
              <aside class="inspector" id="api-inspector-host"></aside>
            </div>
          `;
          renderEndpointRowsOnly();
          renderEndpointInspector();
          $("ep-search").oninput = (e) => { state.search = e.target.value; renderEndpointRowsOnly(); renderEndpointInspector(); };
          $("btn-density").onclick = (e) => { state._densityTouched = true; state.density = state.density === "compact" ? "comfortable" : "compact"; e.target.textContent = "Density: " + (state.density === "compact" ? "Compact" : "Comfortable"); renderEndpointRowsOnly(); };
          $("ep-status-pills").onclick = (e) => { const b = e.target.closest("[data-status]"); if (!b) return; state.statusFilter = b.dataset.status; $("ep-status-pills").querySelectorAll("[data-status]").forEach((x) => x.classList.toggle("active", x === b)); renderEndpointRowsOnly(); renderEndpointInspector(); };
          $("ep-kind-pills").onclick = (e) => { const b = e.target.closest("[data-kind]"); if (!b) return; state.kindFilter = b.dataset.kind; $("ep-kind-pills").querySelectorAll("[data-kind]").forEach((x) => x.classList.toggle("active", x === b)); renderEndpointRowsOnly(); renderEndpointInspector(); };
        } else if (state.tab === "consumers") {
          $("view-title").textContent = "Consumer Map";
          host.innerHTML = `
            <div class="graph-shell">
              <div class="graph-toolbar">
                <div>
                  <h2 style="margin:0;font-size:15px;">Producer → Endpoint → Consumer Graph (Cytoscape.js)</h2>
                  <div style="font-size:12px;color:var(--muted);">Interactive graph layouts + predecessor/successor blast-radius isolation across contracts &amp; SDKs.</div>
                </div>
                <div class="graph-controls">
                  <div style="display:inline-flex;border:1px solid var(--border);border-radius:6px;padding:2px;background:var(--surface-2);" id="cy-layout-tabs">
                    ${[["breadthfirst","Breadthfirst"],["concentric","Concentric"],["cose","Cose"],["circle","Circle"]].map(([k, lbl]) => `<button type="button" class="seg-tab ${state.cyLayoutName === k ? "active" : ""}" data-cy-layout="${k}">${lbl}</button>`).join("")}
                  </div>
                  <button type="button" class="btn btn-sm" id="btn-cy-fit">Fit</button>
                  <button type="button" class="btn btn-sm" id="btn-cy-export-png">📸 Export PNG</button>
                  <div class="graph-legend" style="margin-left:4px;">
                    <span class="graph-legend-item"><span class="dot dot-green"></span> Synced</span>
                    <span class="graph-legend-item"><span class="dot dot-amber"></span> SDK Drift</span>
                    <span class="graph-legend-item"><span class="dot dot-red"></span> Breaking Pending</span>
                  </div>
                </div>
              </div>
              <div id="cy-graph" class="cy-graph" role="region" aria-label="Interactive Cytoscape Producer to Endpoint to Consumer blast-radius graph"></div>
              <div class="graph-statusbar">
                <div id="canvas-isolation-info" style="color:var(--muted);"></div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm" id="btn-clear-isolation" style="display:none;">Clear Isolation</button>
                  <button class="btn btn-sm" id="btn-inspect-isolated" style="display:none;">Inspect Endpoint →</button>
                  <button class="btn btn-accent btn-sm" id="btn-queue-impacted">Queue Impacted Endpoints</button>
                  <button class="btn btn-sm" id="btn-canvas-sync">✦ Sync OpenAPI &amp; SDKs</button>
                </div>
              </div>
            </div>

            <div style="display:grid;gap:12px;">
              ${consumers.map((c) => {
                const hasIssue = c.driftCount + c.breakingCount > 0;
                const isIso = state.canvasIsolatedKey === `cons:${c.name}`;
                return `
                  <div class="panel panel-pad" style="border-left:3px solid ${c.breakingCount ? "var(--red)" : c.driftCount ? "var(--amber)" : "var(--green)"};${isIso ? "border-color:var(--accent);" : ""}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <code style="font-size:14px;font-weight:700;">${esc(c.name)}</code>
                        <span class="pill">${c.endpoints.length} contracts</span>
                        ${c.breakingCount ? `<span class="pill pill-red">${c.breakingCount} breaking-pending</span>` : ""}
                        ${c.driftCount ? `<span class="pill pill-amber">${c.driftCount} sdk-drift</span>` : ""}
                        ${!hasIssue ? `<span class="pill pill-green">All synced</span>` : ""}
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button class="btn btn-sm" data-isolate-consumer="${esc(c.name)}">Isolate on Graph</button>
                        ${hasIssue ? `<button class="btn btn-sm" data-queue-consumer="${esc(c.name)}">+ Queue Drifted (${c.driftCount + c.breakingCount})</button>` : ""}
                      </div>
                    </div>
                    <div style="display:grid;gap:6px;">
                      ${c.endpoints.map((ep) => {
                        const meta = statusMeta(ep.status);
                        return `
                          <div style="padding:7px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                              <span class="dot ${meta.dot}"></span>
                              <span class="pill pill-mono">${esc(ep.method)}</span>
                              <code style="font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ep.path)}</code>
                              <span class="pill">${esc(ep.kind)} · ${esc(ep.version)}</span>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;">
                              <span class="pill ${meta.pill}">${esc(meta.label)}</span>
                              <button class="btn btn-sm" data-jump-ep="${esc(ep.id)}">Inspect →</button>
                            </div>
                          </div>
                        `;
                      }).join("")}
                    </div>
                  </div>
                `;
              }).join("") || `<div class="panel panel-pad" style="color:var(--faint);">No downstream consumers declared yet.</div>`}
            </div>
          `;
          initContractCanvas();
          $("cy-layout-tabs").onclick = (e) => {
            const b = e.target.closest("[data-cy-layout]");
            if (!b) return;
            const layoutName = b.dataset.cyLayout;
            $("cy-layout-tabs").querySelectorAll("[data-cy-layout]").forEach((x) => x.classList.toggle("active", x === b));
            runCyLayout(layoutName);
          };
          $("btn-cy-fit").onclick = () => {
            if (cyInstance) cyInstance.fit(undefined, 28);
          };
          $("btn-cy-export-png").onclick = () => {
            if (!cyInstance) return;
            const th = readCanvasTheme();
            const url = cyInstance.png({ full: true, bg: th.surface });
            const a = document.createElement("a");
            a.href = url;
            a.download = `${SLATE_ID}-graph.png`;
            a.click();
            toast("Exported Cytoscape graph PNG");
          };
          $("btn-clear-isolation").onclick = () => {
            state.canvasIsolatedKey = null;
            updateCanvasStatusBar();
            renderContractCanvas();
          };
          $("btn-queue-impacted").onclick = () => {
            const iso = getContractIsolation(state.canvasIsolatedKey);
            let added = 0;
            iso.impactedEpIds.forEach((id) => {
              if (!state.selected.has(id)) added++;
              state.selected.add(id);
            });
            renderSelectionUI();
            updateCanvasStatusBar();
            renderContractCanvas();
            toast(iso.impactedEpIds.length ? `Queued ${iso.impactedEpIds.length} impacted endpoint${iso.impactedEpIds.length === 1 ? "" : "s"} (${added} new)` : "No impacted endpoints to queue");
          };
          $("btn-canvas-sync").onclick = () => {
            state.promptMode = "sync-contracts";
            openStudio(true);
          };
        } else if (state.tab === "breaking") {
          $("view-title").textContent = "Breaking Log";
          host.innerHTML = `
            <div style="display:grid;gap:10px;">
              ${breakingLog.map((b) => {
                const ep = eps.find((x) => x.id === b.endpointId);
                return `
                  <div class="panel panel-pad" style="border-left:3px solid ${b.notified ? "var(--green)" : "var(--red)"};">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <span class="pill pill-mono">${esc(b.id)}</span>
                        <button class="btn btn-sm" data-jump-ep="${esc(b.endpointId)}" title="Inspect endpoint">${esc(b.endpointId)}${ep ? " · " + esc(ep.path) : ""}</button>
                        <span class="pill pill-mono">${esc(b.date)}</span>
                      </div>
                      <label style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer;padding:3px 9px;border-radius:6px;border:1px solid var(--border);background:var(--surface-2);">
                        <input type="checkbox" class="chk" data-breaking-notified="${esc(b.id)}" ${b.notified ? "checked" : ""} />
                        <span style="color:${b.notified ? "var(--green)" : "var(--amber)"};">${b.notified ? "Consumers Notified" : "Pending Notification"}</span>
                      </label>
                    </div>
                    <div style="font-weight:600;margin-bottom:4px;">${esc(b.change)}</div>
                    <div style="font-size:12.5px;color:var(--muted);"><strong>Migration Window:</strong> ${esc(b.migrationWindow)}</div>
                  </div>
                `;
              }).join("") || `<div class="panel panel-pad" style="color:var(--faint);">No breaking changes logged.</div>`}
            </div>
          `;
        } else if (state.tab === "schema") {
          $("view-title").textContent = "Schema & Theme";
          const ui = mergedUi();
          const valCmd = `node -e 'const fs=require("fs"),r=fs.readFileSync("api-contracts.js","utf8"); JSON.parse(r.replace(/^\\s*\\(window\\.__AGENT_SLATES__\\s*\\|\\|=\\s*\\{\\}\\)\\[[^\\]]+\\]\\s*=\\s*/,"").replace(/;\\s*$/,"")); console.log("api-contracts.js valid");'`;
          host.innerHTML = `
            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">Theme &amp; Identity Customizer (<code>project.ui</code>)</h2>
                  <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted);">Customize colors, tint, default mode, and density per project.</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-copy-ui-json">Copy project.ui JSON</button>
                  <button class="btn btn-accent btn-sm" id="btn-save-ui-js">💾 Save api-contracts.js</button>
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
                <div><div class="insp-lbl">Accent Color</div><input id="ui-accent" type="color" class="input" style="width:100%;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.accentColor || ui.headerAccent || "") ? (ui.accentColor || ui.headerAccent) : "#0f766e")}" /></div>
                <div><div class="insp-lbl">Sidebar Color</div><div style="display:flex;gap:5px;"><input id="ui-sidebar" type="color" class="input" style="flex:1;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.sidebarColor || ui.headerColor || "") ? (ui.sidebarColor || ui.headerColor) : "#0e1d1d")}" /><button class="btn btn-sm" id="btn-sb-neutral">Neutral</button></div></div>
              </div>
              <pre class="code-box" id="ui-json-preview"></pre>
            </div>

            <div class="panel panel-pad" style="margin-bottom:14px;">
              <h2 style="margin:0 0 10px;font-size:15.5px;">API Versioning Guardrails (${(d.guardrails || []).length})</h2>
              <div style="display:grid;gap:8px;">
                ${(d.guardrails || []).map((g) => `
                  <div style="padding:10px 12px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);">
                    <div style="display:flex;gap:6px;margin-bottom:4px;"><span class="pill pill-mono">${esc(g.id)}</span><span class="pill pill-accent">${esc(g.area)}</span></div>
                    <div style="font-weight:650;margin-bottom:2px;">${esc(g.rule)}</div>
                    <div style="font-size:12.5px;color:var(--muted);">${esc(g.why)}</div>
                  </div>
                `).join("")}
              </div>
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
        return `Read \`api-contracts.html\` (\`<script id="llm-install-instructions">\`) and follow \`## INSTALL\` completely for this repo: inspect OpenAPI specs, API handlers, webhooks, events, and SDKs, create \`api-contracts.js\`, patch \`AGENTS.md\`, validate JSON, and return a clickable \`file://\` link.`;
      }

      function buildRemixPrompt() {
        return [
          `Customize \`api-contracts.html\` directly (single-file Agent Slate, Spec v1.0).`,
          ``,
          `Rules:`,
          `1. Preserve the offline CSP (\`meta[http-equiv="Content-Security-Policy"]\`), \`#agent-slate-manifest\`, \`#llm-install-instructions\`, and the \`<!-- agent-slate:vendor:start -->\` zone (providing read-only global \`window.cytoscape\`).`,
          `2. Make UI, styling, or behavior edits strictly inside the clearly marked HTML/CSS/JS zones (\`<!-- SLATE:BODY -->\`, \`/* SLATE:STYLE */\`, \`/* SLATE:APP */\`), keeping the \`window.__AGENT_SLATES__["api-contracts"]\` data contract intact so \`api-contracts.js\` stays compatible.`,
          `3. If editing inside a source-backed repo (\`src/api-contracts/\`), prefer editing those source files and running \`node scripts/pack-slate.mjs --slate api-contracts\` — otherwise edit \`api-contracts.html\` directly in-place and run \`node scripts/validate-slate.mjs api-contracts.html\`.`,
          ``,
          `Here is what I want to change:`
        ].join("\n");
      }

      function compilePrompt() {
        const d = state.data;
        const eps = d.endpoints || [];
        const chosen = state.selected.size ? eps.filter((x) => state.selected.has(x.id)) : eps;
        const lines = [];

        if (state.promptMode === "chat-app") {
          lines.push(`# ${d.project.name || "API"} Contract Review — ChatGPT / Claude Desktop`, "");
          lines.push("Review the API, webhook, and event contracts below. I am using a browser app without filesystem access.");
          lines.push("1. Flag any schema drift, backwards-compatibility risks, or missing consumer migrations.");
          lines.push("2. End with ONE fenced `json` code block containing updated `endpoints` / `breakingLog` (preserving `id`s) so I can click **Paste AI Reply**.");
          if (state.extraNote.trim()) lines.push("", "## Notes", state.extraNote.trim());
          lines.push("", "## Contracts (JSON)", "```json", JSON.stringify({ endpoints: chosen, breakingLog: d.breakingLog || [] }, null, 2), "```");
          return lines.join("\n");
        }

        if (state.promptMode === "sync-contracts") {
          lines.push(`# Sync OpenAPI, Handlers & SDK Types — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Contract ledger: \`api-contracts.js\``, "", "## Instructions");
          lines.push("1. Compare the contracts below against actual route handlers, OpenAPI/JSON Schema files, webhook dispatchers, and event producers/consumers.");
          lines.push("2. Fix drifted SDK types and contract tests, mark resolved contracts `status: \"synced\"` in `api-contracts.js`, and validate.");
        } else if (state.promptMode === "breaking-check") {
          lines.push(`# Breaking-Change & Migration Audit — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Instructions");
          lines.push("Inspect every contract and downstream consumer below for unannounced breaking schema changes, missing deprecation adapters, or unnotified breakingLog entries.");
        } else if (state.promptMode === "update-sdks") {
          lines.push(`# Regenerate Downstream SDKs & Contract Tests — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Instructions");
          lines.push("Regenerate/update all affected SDK clients (`sdk-ts`, `sdk-py`, `sdk-go`, etc.) and consumer contract tests for the contracts below, then update `api-contracts.js`.");
        } else {
          lines.push(`# Single-Agent Contract Fix — ${d.project.name}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, "", "## Protocol");
          lines.push("Implement the required schema fixes, backwards-compatibility shims, and contract tests for the contracts below in priority order, then update `api-contracts.js`.");
        }

        if (state.extraNote.trim()) lines.push("", "## Constraints from Owner", state.extraNote.trim());
        lines.push("", `## Contracts (${chosen.length})`);
        chosen.forEach((ep) => {
          lines.push("", `### ${ep.id} [${ep.kind} · ${ep.version}]: ${ep.method} ${ep.path}`);
          lines.push(`- **Status:** ${ep.status}`);
          lines.push(`- **Consumers:** ${(ep.consumers || []).join(", ") || "none"}`);
          if (ep.diffNote) lines.push(`- **Diff Note:** ${ep.diffNote}`);
          if (ep.humanNote) lines.push(`- **Human Note:** ${ep.humanNote}`);
          lines.push(`- **Request Schema:** \`${JSON.stringify(ep.requestSchema)}\``);
          lines.push(`- **Response Schema:** \`${JSON.stringify(ep.responseSchema)}\``);
        });

        if (state.includeGuardrails) {
          const unnotified = (d.breakingLog || []).filter((b) => !b.notified);
          if (unnotified.length) {
            lines.push("", "## Unnotified Breaking Changes");
            unnotified.forEach((b) => lines.push(`- **${b.id} [${b.endpointId} · ${b.date}]:** ${b.change} (Window: ${b.migrationWindow})`));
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
        $("prompt-stats").textContent = `${state.selected.size ? state.selected.size + " queued" : "All contracts"} · ${text.length.toLocaleString()} chars`;
      }

      function renderSelectionUI() {
        const ids = Array.from(state.selected);
        $("studio-count").textContent = ids.length ? `${ids.length} queued` : "0";
        $("selection-bar").classList.toggle("visible", ids.length > 0 && !state.studioOpen);
        $("sel-summary").textContent = `${ids.length} queued`;
        $("sel-chips").innerHTML = ids.length
          ? ids.map((id) => `<span class="q-chip">${esc(id)} <button type="button" data-unqueue="${esc(id)}">×</button></span>`).join("")
          : `<span style="font-size:12px;color:var(--faint);">All contracts included by default, or check specific ones.</span>`;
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
          { label: "Action: Sync OpenAPI & SDKs", kind: "action", act: "sync" },
          { label: "Action: Paste AI Reply (ChatGPT / Claude)", kind: "action", act: "paste" },
          { label: "Action: Save api-contracts.js", kind: "action", act: "save" },
          { label: "Action: ✨ Remix with AI (Copy Direct-Edit Prompt)", kind: "action", act: "remix" },
          { label: "Action: Toggle Theme", kind: "action", act: "theme" },
          { label: "Action: Start Help Tour (?)", kind: "action", act: "tour" }
        ];
        (d.endpoints || []).forEach((ep) => entries.push({ label: `${ep.id} — ${ep.method} ${ep.path} (${ep.status})`, kind: "endpoint", id: ep.id }));
        aggregateConsumers().forEach((c) => entries.push({ label: `Consumer: ${c.name} (${c.endpoints.length} contracts)`, kind: "consumer", id: c.name }));
        (d.breakingLog || []).forEach((b) => entries.push({ label: `${b.id} [${b.endpointId}] — ${b.change}`, kind: "breaking", id: b.id }));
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
        renderSessionDiffBar();
        applyBranding();
        renderCounts();
        renderMain();
        renderSelectionUI();
      }

      document.addEventListener("click", (e) => {
        const nav = e.target.closest(".nav-btn[data-tab]"); if (nav) { setTab(nav.dataset.tab); return; }
        if (e.target.matches(".ep-chk")) { e.stopPropagation(); const id = e.target.dataset.id; if (e.target.checked) state.selected.add(id); else state.selected.delete(id); renderSelectionUI(); renderEndpointInspector(); return; }
        const focusRow = e.target.closest("[data-focus-ep]");
        if (focusRow && !e.target.closest("input, button")) { state.focusedId = focusRow.getAttribute("data-focus-ep"); document.querySelectorAll(".ep-row").forEach((r) => r.classList.toggle("focused", r === focusRow)); renderEndpointInspector(); return; }
        const jumpEp = e.target.closest("[data-jump-ep]");
        if (jumpEp) { const epId = jumpEp.getAttribute("data-jump-ep"); if (epId) { state.focusedId = epId; state.statusFilter = "all"; state.kindFilter = "all"; setTab("endpoints"); } return; }
        const isoCons = e.target.closest("[data-isolate-consumer]");
        if (isoCons) {
          const name = isoCons.getAttribute("data-isolate-consumer");
          state.canvasIsolatedKey = `cons:${name}`;
          if (state.tab !== "consumers") setTab("consumers");
          else { updateCanvasStatusBar(); renderContractCanvas(); }
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        const qCons = e.target.closest("[data-queue-consumer]");
        if (qCons) {
          const name = qCons.getAttribute("data-queue-consumer");
          let added = 0;
          (state.data.endpoints || []).forEach((ep) => { if ((ep.consumers || []).includes(name) && ep.status !== "synced") { state.selected.add(ep.id); added++; } });
          renderSelectionUI();
          if (state.tab === "consumers") { updateCanvasStatusBar(); renderContractCanvas(); }
          toast(`Queued ${added} drifted contract${added === 1 ? "" : "s"} for ${name}`);
          return;
        }
        const tq = e.target.closest("[data-toggle-queue]");
        if (tq) { const id = tq.getAttribute("data-toggle-queue"); if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id); renderSelectionUI(); if (state.tab === "overview") renderMain(); else if (state.tab === "consumers") { updateCanvasStatusBar(); renderContractCanvas(); } else { renderEndpointRowsOnly(); renderEndpointInspector(); } return; }
        const unq = e.target.closest("[data-unqueue]");
        if (unq) { state.selected.delete(unq.getAttribute("data-unqueue")); renderSelectionUI(); if (state.tab === "overview") renderMain(); else if (state.tab === "consumers") { updateCanvasStatusBar(); renderContractCanvas(); } else { renderEndpointRowsOnly(); renderEndpointInspector(); } return; }
        const cmd = e.target.closest(".cmd-item");
        if (cmd) {
          $("cmd-modal").classList.remove("open");
          const kind = cmd.dataset.cmdKind;
          if (kind === "action") {
            if (cmd.dataset.cmdAct === "sync") { state.promptMode = "sync-contracts"; openStudio(true); }
            else if (cmd.dataset.cmdAct === "paste") openPasteModal();
            else if (cmd.dataset.cmdAct === "save") saveSlateJs();
            else if (cmd.dataset.cmdAct === "remix") copyText(buildRemixPrompt(), "Remix prompt copied");
            else if (cmd.dataset.cmdAct === "theme") $("btn-theme").click();
            else if (cmd.dataset.cmdAct === "tour") startTour();
          } else if (kind === "endpoint") { state.focusedId = cmd.dataset.cmdId; state.statusFilter = "all"; state.kindFilter = "all"; setTab("endpoints"); }
          else if (kind === "consumer") setTab("consumers");
          else if (kind === "breaking") setTab("breaking");
        }
      });

      document.addEventListener("change", (e) => {
        if (e.target.matches("[data-ep-status]")) {
          const ep = (state.data.endpoints || []).find((x) => x.id === e.target.getAttribute("data-ep-status"));
          if (ep) { ep.status = e.target.value; markDirty(true); renderCounts(); renderEndpointRowsOnly(); renderEndpointInspector(); syncPromptOutput(); }
        } else if (e.target.matches("[data-breaking-notified]")) {
          const b = (state.data.breakingLog || []).find((x) => x.id === e.target.getAttribute("data-breaking-notified"));
          if (b) { b.notified = e.target.checked; markDirty(true); renderCounts(); renderMain(); syncPromptOutput(); }
        }
      });

      $("btn-theme").onclick = () => { const dark = document.documentElement.classList.toggle("dark"); try { localStorage.setItem(`agent-slate-theme:${SLATE_ID}`, dark ? "dark" : "light"); } catch {} applyBranding(dark ? "dark" : "light"); };
      $("btn-reload").onclick = () => { const s = document.createElement("script"); s.src = `./api-contracts.js?t=${Date.now()}`; s.onload = () => { loadInitialData(); renderAll(); toast("Reloaded"); }; s.onerror = () => toast("No ./api-contracts.js found (Demo)"); document.body.appendChild(s); };
      $("btn-save-js").onclick = saveSlateJs;
      $("btn-open-file").onclick = openSlateFile;
      $("btn-reset-draft").onclick = () => { clearBrowserDraft(); loadInitialData(); renderAll(); toast("Draft cleared"); };
      $("btn-copy-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      $("btn-export").onclick = () => { const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "api-contracts.json"; a.click(); URL.revokeObjectURL(a.href); };
      $("file-import").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => loadFileText(r.result, f.name, null); r.readAsText(f); e.target.value = ""; };

      $("btn-sync-contracts").onclick = () => { state.promptMode = "sync-contracts"; openStudio(true); };
      $("btn-toggle-studio").onclick = () => openStudio(!state.studioOpen);
      $("btn-open-studio-bar").onclick = () => openStudio(true);
      $("btn-close-studio").onclick = () => openStudio(false);
      $("studio-backdrop").onclick = (e) => { if (e.target === $("studio-backdrop")) openStudio(false); };
      $("btn-clear-sel").onclick = $("btn-drawer-clear").onclick = () => { state.selected.clear(); renderSelectionUI(); if (state.tab === "overview") renderMain(); else if (state.tab === "consumers") { updateCanvasStatusBar(); renderContractCanvas(); } else if (state.tab === "endpoints") { renderEndpointRowsOnly(); renderEndpointInspector(); } };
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
      $("btn-apply-paste").onclick = () => { if (!state.parsedPaste) return; state.data = state.parsedPaste.nextData; markDirty(true); refreshSessionDiff(); $("paste-modal").classList.remove("open"); renderAll(); toast(`Applied (${state.parsedPaste.summary})`); };

      $("btn-open-cmd").onclick = openCmd;
      $("cmd-modal").onclick = (e) => { if (e.target === $("cmd-modal")) $("cmd-modal").classList.remove("open"); };
      $("cmd-input").oninput = (e) => renderCmdResults(e.target.value);

      const TOUR_STEPS = [
        {
          title: "Welcome to API Contract Explorer",
          body: "Track REST endpoints, webhooks, and event schemas alongside downstream consumers, OpenAPI/SDK drift, and breaking-change windows.",
          tip: "Works offline with coding agents or ChatGPT / Claude Desktop (? replays tour).",
          target: null,
          studio: false
        },
        {
          title: "Contract Drift & Breaking Snapshot",
          body: "Overview highlights total contracts, OpenAPI/SDK drift flags, unnotified breaking changes, and impacted consumers at a glance.",
          tip: "Jump directly from any drift alert into the schema inspector.",
          tab: "overview",
          target: ".metric-strip",
          studio: false
        },
        {
          title: "Inspect Schemas & Flag Drift",
          body: "Filter by REST, Webhook, or Event, compare request/response JSON schemas, update sync status, and record migration notes.",
          tip: "Status changes and notes auto-save to your browser draft.",
          tab: "endpoints",
          target: "#api-inspector-host",
          studio: false
        },
        {
          title: "Cytoscape.js Blast-Radius Graph",
          body: "Explore Producer → Endpoint → Consumer dependencies with Cytoscape.js layouts (Breadthfirst, Concentric, Cose, Circle), click any node to isolate predecessors/successors, and export a PNG.",
          tip: "Click any node to spotlight its blast radius, then click Queue Impacted Endpoints.",
          tab: "consumers",
          target: "#cy-graph",
          studio: false
        },
        {
          title: "Sync OpenAPI, SDK Types & Tests",
          body: "Click Sync OpenAPI & SDKs to open Prompt Studio with exact schemas, diff notes, and guardrails ready for your agent.",
          tip: "Switch modes for Breaking Check, Update SDKs, or Chat App.",
          target: "#btn-sync-contracts",
          studio: false
        },
        {
          title: "Customize Theme & Guardrails",
          body: "Pick a preset theme or customize colors, review API versioning guardrails, and save your changes directly to api-contracts.js.",
          tip: "Press Done or Esc to finish this tour.",
          tab: "schema",
          target: "#ui-presets",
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
