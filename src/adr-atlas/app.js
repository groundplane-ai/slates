    (function () {
      const MANIFEST = JSON.parse(document.getElementById("agent-slate-manifest").textContent);
      const SLATE_ID = MANIFEST.id;
      const DRAFT_KEY = `agent-slate-draft:${SLATE_ID}`;
      const TOUR_KEY = `agent-slate-tour-seen:${SLATE_ID}`;
      const SEEN_KEY = `agent-slate-seen:${SLATE_ID}`;
      const VALID_TABS = ["overview", "adrs", "map", "glossary", "schema"];

      const DEMO_DATA = {
        schemaVersion: "1.0",
        project: {
          name: "PulseCloud",
          subtitle: "Multi-Tenant SaaS Control Plane & Metering API",
          ownerName: "Maya Chen",
          workspaceRoot: "/Users/maya/code/pulsecloud",
          updatedAt: "2026-12-01T09:30:00Z",
          updatedBy: "claude",
          ui: {
            accentColor: "#4f46e5",
            sidebarColor: "#14161f",
            surfaceTint: "cool",
            defaultMode: "light",
            density: "comfortable",
            title: "ADR Atlas",
            badgeText: "AA",
            browserTabTitle: "PulseCloud · ADR Atlas",
            faviconColor: "#4f46e5"
          }
        },
        adrs: [
          {
            id: "ADR-001",
            number: 1,
            title: "Use shared PostgreSQL schema with tenant_id column filters",
            status: "superseded",
            date: "2025-04-10",
            reviewBy: "",
            supersedes: "",
            supersededBy: "ADR-004",
            area: "Data & Tenancy",
            owner: "Data Platform",
            context: "Early MVP needed fast onboarding across hundreds of trial workspaces without per-tenant schema migrations.",
            decision: "Store all tenant rows in shared tables keyed by tenant_id, relying on application repository helpers to inject WHERE tenant_id = $1.",
            consequences: "Simple migrations early on, but a single omitted WHERE clause in ad-hoc SQL created cross-tenant leak risk.",
            files: ["packages/db/src/client.ts", "packages/db/src/legacy-queries.ts"],
            humanNote: "Legacy query helper still referenced in two reporting endpoints; migrate off by Q1."
          },
          {
            id: "ADR-002",
            number: 2,
            title: "Enforce modular monolith boundaries before service extraction",
            status: "accepted",
            date: "2025-07-22",
            reviewBy: "2026-10-15",
            supersedes: "",
            supersededBy: "",
            area: "Core Topology",
            owner: "Staff Eng",
            context: "Splitting billing and identity into separate HTTP microservices prematurely slowed local dev and distributed transactions.",
            decision: "Keep Application and Domain modules in one deployable Fastify process, enforcing strict one-way imports (Edge -> Application -> Domain -> Data) via ESLint boundary rules.",
            consequences: "Zero network hop overhead inside domains; requires discipline to avoid cross-domain table joins.",
            files: ["eslint.config.mjs", "apps/api-core/src/server.ts", "packages/domain/"],
            humanNote: "Review due: check whether billing-domain ingestion throughput warrants an async worker split."
          },
          {
            id: "ADR-003",
            number: 3,
            title: "Idempotent usage metering via outbox table & monotonic sequence keys",
            status: "accepted",
            date: "2025-11-05",
            reviewBy: "2026-12-18",
            supersedes: "",
            supersededBy: "",
            area: "Billing",
            owner: "Revenue Eng",
            context: "Webhook retries and client SDK network drops caused double-counted metered API events during peak spikes.",
            decision: "Require client-supplied idempotencyKey on all metering writes and persist raw usage events inside the same DB transaction as the transactional outbox.",
            consequences: "Guarantees exactly-once invoice aggregation; adds 14-day key index retention overhead in ledger-db.",
            files: ["packages/billing-domain/src/meter.ts", "packages/ledger-db/migrations/0014_outbox.sql"],
            humanNote: ""
          },
          {
            id: "ADR-004",
            number: 4,
            title: "Enforce PostgreSQL Row-Level Security (RLS) via Tenant Context",
            status: "accepted",
            date: "2026-02-18",
            reviewBy: "2027-02-18",
            supersedes: "ADR-001",
            supersededBy: "",
            area: "Data & Tenancy",
            owner: "Security & Data",
            context: "Enterprise SOC2 audit flagged application-only tenant_id filtering from ADR-001 as insufficient defense-in-depth.",
            decision: "Enable PostgreSQL RLS on all multi-tenant tables and set app.current_tenant_id per transaction from the verified AsyncLocalStorage TenantContext.",
            consequences: "Database rejects unscoped queries automatically; background jobs must explicitly assume a scoped tenant role.",
            files: ["packages/ledger-db/src/rls.ts", "packages/core/src/tenant-context.ts", "packages/ledger-db/policies/"],
            humanNote: "Verify admin-bff bypass role is strictly audited in CI."
          },
          {
            id: "ADR-005",
            number: 5,
            title: "Adopt short-lived EdDSA service tokens for Edge-to-Core internal calls",
            status: "proposed",
            date: "2026-11-20",
            reviewBy: "2026-12-10",
            supersedes: "",
            supersededBy: "",
            area: "Security & Edge",
            owner: "Platform Security",
            context: "Shared static HMAC headers between Edge Gateway, Admin BFF, and API Core complicate zero-downtime secret rotation.",
            decision: "Mint 5-minute Ed25519 JWT assertions at Edge Gateway / Admin BFF carrying verified actor and tenant claims, verified in API Core middleware.",
            consequences: "Removes shared static secret from app containers; requires JWKS memory cache with 60s clock-skew tolerance.",
            files: ["apps/edge-gateway/src/auth-forward.ts", "apps/admin-bff/src/proxy.ts", "apps/api-core/src/middleware/internal-jwt.ts"],
            humanNote: "Needs load benchmark at 15k RPS before moving from proposed -> accepted."
          },
          {
            id: "ADR-006",
            number: 6,
            title: "Standardize cursor-based pagination on all public list endpoints",
            status: "deprecated",
            date: "2025-02-01",
            reviewBy: "",
            supersedes: "",
            supersededBy: "",
            area: "API Contracts",
            owner: "DX Team",
            context: "Offset pagination degraded past 50k audit log rows; an early opaque base64 cursor format lacked sort-key stability.",
            decision: "Legacy v1 offset endpoints remain frozen for compatibility; all v2 endpoints follow keyset cursor envelopes.",
            consequences: "Deprecated v1 offset helper remains isolated to /v1/legacy routes until sunset.",
            files: ["apps/api-core/src/v1/pagination.ts"],
            humanNote: ""
          }
        ],
        components: [
          {
            id: "edge-gw",
            name: "Edge API Gateway",
            layer: "Edge",
            path: "apps/edge-gateway/",
            owner: "Platform",
            x: 245,
            y: 62,
            description: "Public ingress reverse proxy handling TLS termination, rate limiting, public JWT verification, and tenant header signing.",
            dependsOn: ["api-core"],
            allowedCallers: ["public-clients", "webhook-senders"],
            invariants: ["INV-01", "INV-04"]
          },
          {
            id: "admin-bff",
            name: "Admin Console BFF",
            layer: "Edge",
            path: "apps/admin-bff/",
            owner: "DX & Support",
            x: 575,
            y: 62,
            description: "Internal operator backend-for-frontend serving support tooling, tenant impersonation audit trails, and feature flag toggles.",
            dependsOn: ["api-core"],
            allowedCallers: ["internal-vpn-sso"],
            invariants: ["INV-01", "INV-03"]
          },
          {
            id: "api-core",
            name: "API Core Orchestrator",
            layer: "Application",
            path: "apps/api-core/",
            owner: "Core Platform",
            x: 410,
            y: 162,
            description: "Stateless Fastify application layer validating DTOs, initializing TenantContext, and orchestrating domain use-cases.",
            dependsOn: ["billing-domain", "identity-domain"],
            allowedCallers: ["edge-gw", "admin-bff"],
            invariants: ["INV-02", "INV-03"]
          },
          {
            id: "billing-domain",
            name: "Billing & Metering Domain",
            layer: "Domain",
            path: "packages/billing-domain/",
            owner: "Revenue Eng",
            x: 235,
            y: 262,
            description: "Pure domain logic for subscription plans, idempotent usage metering, overage calculation, and invoice outbox emission.",
            dependsOn: ["ledger-db"],
            allowedCallers: ["api-core"],
            invariants: ["INV-02", "INV-05"]
          },
          {
            id: "identity-domain",
            name: "Identity & RBAC Domain",
            layer: "Domain",
            path: "packages/identity-domain/",
            owner: "Security",
            x: 585,
            y: 262,
            description: "Handles workspace memberships, SAML/OIDC bindings, role policy evaluation, and scoped API key issuance.",
            dependsOn: ["ledger-db"],
            allowedCallers: ["api-core"],
            invariants: ["INV-02", "INV-04"]
          },
          {
            id: "ledger-db",
            name: "PostgreSQL RLS Ledger",
            layer: "Data",
            path: "packages/ledger-db/",
            owner: "Data Platform",
            x: 410,
            y: 362,
            description: "Multi-tenant PostgreSQL persistence tier enforcing Row-Level Security policies, outbox tables, and migration tooling.",
            dependsOn: [],
            allowedCallers: ["billing-domain", "identity-domain"],
            invariants: ["INV-01", "INV-03", "INV-05"]
          }
        ],
        invariants: [
          {
            id: "INV-01",
            rule: "Edge components (edge-gw, admin-bff) must never import packages/ledger-db or query PostgreSQL directly.",
            severity: "must",
            enforcedBy: "eslint-plugin-boundaries + CI arch test",
            scope: "apps/edge-gateway/**, apps/admin-bff/**",
            status: "enforced",
            note: "Verified cleanly on main; zero direct pg imports in Edge."
          },
          {
            id: "INV-02",
            rule: "Domain packages (billing-domain, identity-domain) must not import each other directly; cross-domain orchestration belongs in api-core.",
            severity: "must",
            enforcedBy: "TS project references + dependency-cruiser",
            scope: "packages/*-domain/**",
            status: "drift",
            note: "billing-domain/src/seat-sync.ts currently imports an internal helper from identity-domain; needs extraction to api-core."
          },
          {
            id: "INV-03",
            rule: "All database transactions handling tenant data must run inside TenantContext with PostgreSQL RLS active.",
            severity: "must",
            enforcedBy: "packages/ledger-db/src/rls.ts wrapper",
            scope: "packages/ledger-db/**",
            status: "enforced",
            note: "Two legacy reporting queries from ADR-001 remain flagged for migration."
          },
          {
            id: "INV-04",
            rule: "Internal service-to-service assertions must expire within 5 minutes and never reuse external user JWTs.",
            severity: "should",
            enforcedBy: "Proposed in ADR-005 (pending rollout)",
            scope: "apps/*/src/auth*",
            status: "unknown",
            note: "Awaiting ADR-005 load test and rollout."
          },
          {
            id: "INV-05",
            rule: "Metered usage mutations must require a client idempotencyKey and write atomically with the billing outbox.",
            severity: "must",
            enforcedBy: "Schema validator + integration suite",
            scope: "packages/billing-domain/src/meter.ts",
            status: "enforced",
            note: ""
          }
        ],
        glossary: [
          {
            id: "GLS-01",
            term: "TenantContext",
            livesIn: "packages/core/src/tenant-context.ts",
            summary: "AsyncLocalStorage carrier holding verified tenantId, actorId, and role scopes across async handlers.",
            relatedAdrs: ["ADR-004", "ADR-001"]
          },
          {
            id: "GLS-02",
            term: "RLS Policy Guard",
            livesIn: "packages/ledger-db/src/rls.ts",
            summary: "Transaction wrapper issuing SET LOCAL app.current_tenant_id before executing any domain query.",
            relatedAdrs: ["ADR-004"]
          },
          {
            id: "GLS-03",
            term: "Metering Outbox",
            livesIn: "packages/billing-domain/src/meter.ts",
            summary: "Idempotent usage event writer committing invoiceable units alongside outbox queue rows.",
            relatedAdrs: ["ADR-003"]
          },
          {
            id: "GLS-04",
            term: "Boundary Rules",
            livesIn: "eslint.config.mjs",
            summary: "Static import lint rules enforcing Edge -> Application -> Domain -> Data layering.",
            relatedAdrs: ["ADR-002"]
          },
          {
            id: "GLS-05",
            term: "Internal Service JWT",
            livesIn: "apps/api-core/src/middleware/internal-jwt.ts",
            summary: "Proposed Ed25519 short-lived assertion verifier replacing static HMAC internal headers.",
            relatedAdrs: ["ADR-005"]
          },
          {
            id: "GLS-06",
            term: "Keyset Pagination",
            livesIn: "apps/api-core/src/http/cursor.ts",
            summary: "Stable cursor encoder/decoder used by all v2 collection endpoints.",
            relatedAdrs: ["ADR-006"]
          },
          {
            id: "GLS-07",
            term: "Admin Impersonation Audit",
            livesIn: "apps/admin-bff/src/audit-log.ts",
            summary: "Tamper-evident audit sink recording operator support sessions and reason codes.",
            relatedAdrs: ["ADR-002", "ADR-004"]
          }
        ]
      };

      const UI_PRESETS = [
        { name: "Atlas Indigo", accentColor: "#4f46e5", sidebarColor: "#14161f", surfaceTint: "cool", defaultMode: "light" },
        { name: "Linear Neutral", accentColor: "#4f46e5", sidebarColor: "", surfaceTint: "neutral", defaultMode: "system" },
        { name: "Warm Paper", accentColor: "#c25934", sidebarColor: "", surfaceTint: "warm", defaultMode: "light" },
        { name: "Deep Emerald", accentColor: "#0d9488", sidebarColor: "#0b352c", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Navy Classic", accentColor: "#2b50d8", sidebarColor: "#10203d", surfaceTint: "cool", defaultMode: "light" },
        { name: "Obsidian Cyan", accentColor: "#0891b2", sidebarColor: "#090b10", surfaceTint: "obsidian", defaultMode: "dark" }
      ];

      const LAYER_META = {
        Edge:        { yBand: [14, 102],  color: "#0284c7", softLight: "#e0f2fe", softDark: "#0c283e", stroke: "#38bdf8" },
        Application: { yBand: [114, 202], color: "#4f46e5", softLight: "#eef2ff", softDark: "#1c1f3d", stroke: "#818cf8" },
        Domain:      { yBand: [214, 302], color: "#0d9488", softLight: "#ccfbf1", softDark: "#0b2f2c", stroke: "#2dd4bf" },
        Data:        { yBand: [314, 404], color: "#d97706", softLight: "#fef3c7", softDark: "#33220a", stroke: "#fbbf24" }
      };

      const state = {
        data: null, isDemo: false, hasDraft: false, fileHandle: null, dirty: false,
        tab: "overview", adrFilter: "all", adrSearch: "", focusedAdrId: null, density: "comfortable",
        selectedComponentId: null, layerFilter: "all", glossarySearch: "",
        mapZoom: 1, mapOffsetX: 0, mapOffsetY: 0, mapPulses: true, liveSprings: false,
        selected: new Set(), studioOpen: false, promptMode: "drift-audit", includeInvariants: true, extraNote: "", parsedPaste: null,
        changedMap: new Map(),
        tourOpen: false, tourIdx: 0
      };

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
        const isFull = Boolean(incoming.schemaVersion || (incoming.project && Array.isArray(incoming.adrs) && Array.isArray(incoming.components)));
        let added = 0, updated = 0;
        if (isFull) {
          const prevUi = (cur.project && cur.project.ui) || {};
          const next = JSON.parse(JSON.stringify(incoming));
          next.project = next.project || {};
          if (!next.project.ui && Object.keys(prevUi).length) next.project.ui = prevUi;
          next.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
          return { nextData: next, summary: `Full replacement (${(next.adrs || []).length} ADRs, ${(next.components || []).length} components)` };
        }
        if (incoming.project) {
          const prevUi = (cur.project && cur.project.ui) || {};
          cur.project = Object.assign({}, cur.project || {}, incoming.project);
          if (!incoming.project.ui && Object.keys(prevUi).length) cur.project.ui = prevUi;
        }
        for (const key of ["adrs", "components", "invariants", "glossary"]) {
          if (Array.isArray(incoming[key])) {
            const res = mergeById(cur[key], incoming[key]);
            cur[key] = res.list;
            added += res.added;
            updated += res.updated;
          }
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
        refreshSessionDiff();
      }

      function computeRecordSnapshots(data) {
        const snap = {};
        for (const a of (data && data.adrs) || []) {
          if (a && a.id) snap[`adr:${a.id}`] = `${a.status || ""}|${a.supersededBy || ""}|${a.title || ""}|${a.humanNote || ""}`;
        }
        for (const inv of (data && data.invariants) || []) {
          if (inv && inv.id) snap[`inv:${inv.id}`] = `${inv.status || ""}|${inv.rule || ""}|${inv.note || ""}`;
        }
        return snap;
      }
      function refreshSessionDiff() {
        const curr = computeRecordSnapshots(state.data);
        let prev = null;
        try { prev = JSON.parse(localStorage.getItem(SEEN_KEY) || "null"); } catch {}
        if (!prev || typeof prev !== "object") {
          try { localStorage.setItem(SEEN_KEY, JSON.stringify(curr)); } catch {}
          state.changedMap = new Map();
          return;
        }
        const next = new Map();
        for (const [k, fp] of Object.entries(curr)) {
          if (!(k in prev)) next.set(k, "new");
          else if (prev[k] !== fp) next.set(k, "updated");
        }
        state.changedMap = next;
      }
      function markAllChangesSeen() {
        const curr = computeRecordSnapshots(state.data);
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(curr)); } catch {}
        state.changedMap = new Map();
        renderSessionDiffBar();
        renderMain();
        toast("Marked all changes seen");
      }
      function renderSessionDiffBar() {
        const bar = $("session-diff-bar");
        if (!bar) return;
        const vals = Array.from(state.changedMap.values());
        if (!vals.length) { bar.style.display = "none"; return; }
        const nNew = vals.filter((v) => v === "new").length;
        const nUpd = vals.filter((v) => v === "updated").length;
        const parts = [];
        if (nNew) parts.push(`${nNew} new`);
        if (nUpd) parts.push(`${nUpd} updated`);
        $("session-diff-text").innerHTML = `✦ <strong>${vals.length} changed</strong> since last visit (${parts.join(", ")})`;
        bar.style.display = "flex";
      }

      function hexToRgb(hex) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || "").trim()); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null; }
      function hexLuminance(hex) { const rgb = hexToRgb(hex); if (!rgb) return null; const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
      function updateFavicon(text, bg) {
        const label = (text || "AA").slice(0, 3).toUpperCase(); const fs = label.length === 1 ? 34 : label.length === 2 ? 26 : 20;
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
        const badge = (ui.badgeText || "AA").slice(0, 3).toUpperCase();
        $("hdr-mark").textContent = badge;
        $("hdr-title").textContent = ui.title || proj.name || MANIFEST.name;
        $("hdr-ver").textContent = state.isDemo ? `demo · v${MANIFEST.version}` : `${MANIFEST.id} · v${MANIFEST.version}`;
        $("hdr-sub").textContent = `${proj.subtitle || MANIFEST.description}`;
        $("hdr-mode-pill").innerHTML = state.isDemo ? '<span class="dot dot-amber"></span> Demo Preview' : '<span class="dot dot-green"></span> Live';
        document.title = ui.browserTabTitle || `${ui.title || proj.name || "Project"} · ADR Atlas`;
        updateFavicon(badge, ui.faviconColor || accent || "#4f46e5");
      }

      function getAdrReviewState(adr) {
        if (!adr || adr.status === "superseded" || adr.status === "deprecated") return { due: false, overdue: false };
        if (!adr.reviewBy) return { due: false, overdue: false };
        const ts = Date.parse(adr.reviewBy);
        if (!Number.isFinite(ts)) return { due: false, overdue: false };
        const now = Date.now();
        const thirtyDays = 30 * 86400 * 1000;
        return { due: ts <= now + thirtyDays, overdue: ts < now };
      }

      function adrStatusTone(status) {
        if (status === "accepted") return { pill: "pill-green", dot: "dot-green" };
        if (status === "proposed") return { pill: "pill-amber", dot: "dot-amber" };
        if (status === "superseded") return { pill: "pill-accent", dot: "dot-neutral" };
        return { pill: "", dot: "dot-neutral" };
      }

      function syncUrlHash() {
        try {
          const params = new URLSearchParams();
          params.set("tab", state.tab);
          if (state.tab === "adrs" && state.focusedAdrId) params.set("adr", state.focusedAdrId);
          if (state.tab === "map" && state.selectedComponentId) params.set("cmp", state.selectedComponentId);
          history.replaceState(null, "", "#" + params.toString());
        } catch {}
      }

      function applyUrlHash() {
        try {
          const h = (location.hash || "").replace(/^#/, "");
          if (!h) return;
          const p = new URLSearchParams(h);
          const tab = p.get("tab");
          if (tab && VALID_TABS.includes(tab)) state.tab = tab;
          if (p.get("adr")) state.focusedAdrId = p.get("adr");
          if (p.get("cmp")) state.selectedComponentId = p.get("cmp");
        } catch {}
      }

      function renderCounts() {
        const d = state.data;
        const adrs = d.adrs || [];
        const cmps = d.components || [];
        const invs = d.invariants || [];
        const driftCount = invs.filter((x) => x.status === "drift").length;
        const alertCount = adrs.filter((a) => a.status === "proposed" || getAdrReviewState(a).due).length + driftCount;
        const alertEl = $("cnt-alerts");
        alertEl.textContent = alertCount ? String(alertCount) : "";
        alertEl.className = "nav-count" + (alertCount ? " nav-alert" : "");

        const proposedCount = adrs.filter((a) => a.status === "proposed").length;
        const adrEl = $("cnt-adrs");
        adrEl.textContent = proposedCount ? `${proposedCount} prop` : String(adrs.length);
        adrEl.className = "nav-count" + (proposedCount ? " nav-alert" : "");

        $("cnt-components").textContent = String(cmps.length);

        const invEl = $("cnt-invariants");
        invEl.textContent = driftCount ? `${driftCount} drift` : String(invs.length);
        invEl.className = "nav-count" + (driftCount ? " nav-red" : "");

        document.querySelectorAll(".nav-btn[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.tab));
      }

      function setTab(tab) {
        if (!VALID_TABS.includes(tab)) tab = "overview";
        state.tab = tab;
        syncUrlHash();
        renderCounts();
        renderMain();
      }

      function jumpToAdr(adrId) {
        if (!adrId) return;
        state.focusedAdrId = adrId;
        state.adrFilter = "all";
        state.adrSearch = "";
        setTab("adrs");
      }

      function getFilteredAdrs() {
        return (state.data.adrs || []).filter((adr) => {
          if (state.adrFilter !== "all" && adr.status !== state.adrFilter) return false;
          if (state.adrSearch.trim()) {
            const q = state.adrSearch.trim().toLowerCase();
            const hay = [adr.id, adr.title, adr.area, adr.owner, adr.context, adr.decision, (adr.files || []).join(" ")].join(" ").toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      }

      function renderAdrRowsOnly() {
        const host = $("adr-rows-host");
        if (!host) return;
        host.className = "rows-host " + (state.density === "compact" ? "compact" : "");
        const items = getFilteredAdrs();
        if (!items.length) { host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--faint);">No ADRs match the current filter.</div>`; return; }
        if (!state.focusedAdrId || !items.some((x) => x.id === state.focusedAdrId)) state.focusedAdrId = items[0].id;
        host.innerHTML = items.map((adr) => {
          const tone = adrStatusTone(adr.status);
          const rev = getAdrReviewState(adr);
          const chg = state.changedMap.get(`adr:${adr.id}`);
          return `
            <div class="adr-row ${state.focusedAdrId === adr.id ? "focused" : ""}" data-focus-adr="${esc(adr.id)}">
              <input type="checkbox" class="chk queue-chk" data-id="${esc(adr.id)}" ${state.selected.has(adr.id) ? "checked" : ""} />
              <span class="dot ${tone.dot}"></span>
              <span style="font-family:var(--font-mono);font-size:12px;color:var(--faint);">${esc(adr.id)}</span>
              <span style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(adr.title)}</span>
              <span style="display:inline-flex;gap:5px;align-items:center;">
                ${chg ? `<span class="pill ${chg === "new" ? "pill-green" : "pill-accent"}">✦ ${chg === "new" ? "New" : "Updated"}</span>` : ""}
                ${rev.due ? `<span class="pill pill-amber">${rev.overdue ? "Review overdue" : "Due soon"}</span>` : ""}
                <span class="pill ${tone.pill}">${esc(adr.status)}</span>
              </span>
            </div>
          `;
        }).join("");
      }

      function renderAdrInspector() {
        const host = $("adr-inspector-host");
        if (!host) return;
        const adrs = state.data.adrs || [];
        const adr = adrs.find((x) => x.id === state.focusedAdrId) || adrs[0];
        if (!adr) { host.innerHTML = `<div style="color:var(--faint);">Select an ADR to inspect.</div>`; return; }
        const queued = state.selected.has(adr.id);
        const tone = adrStatusTone(adr.status);
        const rev = getAdrReviewState(adr);
        const supTarget = adr.supersedes ? adrs.find((x) => x.id === adr.supersedes) : null;
        const supByTarget = adr.supersededBy ? adrs.find((x) => x.id === adr.supersededBy) : null;

        host.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <span class="pill pill-mono">${esc(adr.id)}</span>
              <span class="pill">${esc(adr.area || "Architecture")}</span>
              <select id="adr-status-select" class="select" style="padding:2px 8px;font-size:12px;" aria-label="ADR Status">
                ${["accepted","proposed","deprecated","superseded"].map((s) => `<option value="${s}" ${adr.status === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
            </div>
            <button class="btn btn-sm ${queued ? "btn-accent" : ""}" data-toggle-queue="${esc(adr.id)}">${queued ? "✓ Queued" : "+ Queue"}</button>
          </div>

          <h2 style="margin:12px 0 6px;font-size:15.5px;line-height:1.35;">${esc(adr.title)}</h2>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <span class="pill ${tone.pill}">${esc(adr.status)}</span>
            ${adr.owner ? `<span class="pill">Owner: ${esc(adr.owner)}</span>` : ""}
            ${adr.date ? `<span class="pill pill-mono">${esc(adr.date)}</span>` : ""}
            ${adr.reviewBy ? `<span class="pill pill-mono ${rev.due ? "pill-amber" : ""}">Review by ${esc(adr.reviewBy)}</span>` : ""}
          </div>

          ${(adr.supersedes || adr.supersededBy) ? `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px;padding:8px 10px;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);align-items:center;">
              <span style="font-size:11px;font-weight:650;text-transform:uppercase;color:var(--faint);">Supersede Chain:</span>
              ${adr.supersedes ? `<button type="button" class="chain-btn" data-jump-adr="${esc(adr.supersedes)}">← Supersedes ${esc(adr.supersedes)}${supTarget ? " · " + esc(supTarget.title.slice(0, 26)) + (supTarget.title.length > 26 ? "…" : "") : ""}</button>` : ""}
              ${adr.supersededBy ? `<button type="button" class="chain-btn" data-jump-adr="${esc(adr.supersededBy)}">Superseded by ${esc(adr.supersededBy)}${supByTarget ? " · " + esc(supByTarget.title.slice(0, 26)) + (supByTarget.title.length > 26 ? "…" : "") : ""} →</button>` : ""}
            </div>
          ` : ""}

          <div class="insp-block">
            <div class="insp-lbl">Context</div>
            <p style="margin:0;color:var(--muted);font-size:13px;">${esc(adr.context || "—")}</p>
          </div>
          <div class="insp-block">
            <div class="insp-lbl">Decision</div>
            <p style="margin:0;font-size:13px;">${esc(adr.decision || "—")}</p>
          </div>
          <div class="insp-block">
            <div class="insp-lbl">Consequences</div>
            <p style="margin:0;color:var(--muted);font-size:13px;">${esc(adr.consequences || "—")}</p>
          </div>
          <div class="insp-block">
            <div class="insp-lbl">Touched Files &amp; Modules (${(adr.files || []).length})</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${(adr.files || []).map((f) => `<span class="pill pill-mono">${esc(f)}</span>`).join("") || `<span style="color:var(--faint);font-size:12px;">No files recorded.</span>`}
            </div>
          </div>
          <div class="insp-block">
            <div class="insp-lbl">Human Note (auto-saved)</div>
            <textarea id="adr-human-note" class="textarea" style="width:100%;min-height:68px;" placeholder="Add review notes, migration caveats, or drift observations…">${esc(adr.humanNote || "")}</textarea>
          </div>
        `;
        $("adr-status-select").onchange = (e) => {
          adr.status = e.target.value;
          markDirty(true);
          renderCounts();
          renderAdrRowsOnly();
          renderAdrInspector();
          syncPromptOutput();
        };
        $("adr-human-note").oninput = (e) => {
          adr.humanNote = e.target.value;
          markDirty(true);
          syncPromptOutput();
        };
      }

      const MAP_WORLD_W = 820, MAP_WORLD_H = 420, NODE_W = 176, NODE_H = 52, NODE_HW = 88, NODE_HH = 26;
      const MIN_ZOOM = 0.55, MAX_ZOOM = 1.85;
      let mapAnimId = 0, mapResizeObs = null, mapHoverId = null;
      let d3Sim = null, d3ZoomBehavior = null, d3SimNodesById = null;
      const mapSizeCache = { cssW: 0, cssH: 0, dpr: 1 };
      const layerColorScale = (window.d3 && typeof window.d3.scaleOrdinal === "function")
        ? window.d3.scaleOrdinal(["Edge", "Application", "Domain", "Data"], ["#0284c7", "#4f46e5", "#0d9488", "#d97706"])
        : null;

      function getBlastRadius(cmps, activeId) {
        const cmpById = new Map(cmps.map((c) => [c.id, c]));
        const active = cmpById.get(activeId) || null;
        const up1 = new Set(), up2 = new Set(), down1 = new Set(), down2 = new Set();
        if (!active) return { active: null, up1, up2, down1, down2, cmpById };
        for (const depId of (active.dependsOn || [])) {
          if (depId !== active.id && cmpById.has(depId)) down1.add(depId);
        }
        for (const d1 of down1) {
          const c1 = cmpById.get(d1);
          for (const d2 of (c1?.dependsOn || [])) {
            if (d2 !== active.id && !down1.has(d2) && cmpById.has(d2)) down2.add(d2);
          }
        }
        for (const c of cmps) {
          if (c.id !== active.id && (c.dependsOn || []).includes(active.id)) up1.add(c.id);
        }
        for (const c of cmps) {
          if (c.id === active.id || up1.has(c.id)) continue;
          if ((c.dependsOn || []).some((d) => up1.has(d))) up2.add(c.id);
        }
        return { active, up1, up2, down1, down2, cmpById };
      }

      function computeCanvasEdge(src, dst) {
        const srcX = Number(src.x) || 410, srcY = Number(src.y) || 210;
        const dstX = Number(dst.x) || 410, dstY = Number(dst.y) || 210;
        const dx = dstX - srcX, dy = dstY - srcY;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return null;
        const scaleExit = Math.min(dx ? (NODE_HW + 2) / Math.abs(dx) : Infinity, dy ? (NODE_HH + 2) / Math.abs(dy) : Infinity);
        const sx = srcX + dx * scaleExit, sy = srcY + dy * scaleExit;
        const scaleEnter = Math.min(dx ? (NODE_HW + 7) / Math.abs(dx) : Infinity, dy ? (NODE_HH + 7) / Math.abs(dy) : Infinity);
        const ex = dstX - dx * scaleEnter, ey = dstY - dy * scaleEnter;
        if (Math.abs(dy) < 12) {
          const cx = (sx + ex) / 2, cy = Math.min(sy, ey) - 34;
          return { kind: "quad", sx, sy, cx1: cx, cy1: cy, ex, ey, angle: Math.atan2(ey - cy, ex - cx) };
        }
        const my = (sy + ey) / 2;
        const tx = Math.abs(ex - sx) < 0.5 && Math.abs(ey - my) < 0.5 ? sx : ex;
        const ty = Math.abs(ey - my) < 0.5 ? sy : my;
        return { kind: "cubic", sx, sy, cx1: sx, cy1: my, cx2: ex, cy2: my, ex, ey, angle: Math.atan2(ey - ty, ex - tx) };
      }

      function evalBezierPoint(edge, t) {
        const mt = 1 - t;
        if (edge.kind === "quad") {
          return {
            x: mt * mt * edge.sx + 2 * mt * t * edge.cx1 + t * t * edge.ex,
            y: mt * mt * edge.sy + 2 * mt * t * edge.cy1 + t * t * edge.ey
          };
        }
        return {
          x: mt * mt * mt * edge.sx + 3 * mt * mt * t * edge.cx1 + 3 * mt * t * t * edge.cx2 + t * t * t * edge.ex,
          y: mt * mt * mt * edge.sy + 3 * mt * mt * t * edge.cy1 + 3 * mt * t * t * edge.cy2 + t * t * t * edge.ey
        };
      }

      function drawRoundedRectPath(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + w - rad, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
        ctx.lineTo(x + w, y + h - rad);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
        ctx.lineTo(x + rad, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
        ctx.lineTo(x, y + rad);
        ctx.quadraticCurveTo(x, y, x + rad, y);
        ctx.closePath();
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
          text: get("--text", "#111827"),
          muted: get("--muted", "#4b5563"),
          faint: get("--faint", "#6b7280"),
          accent: get("--accent", "#4f46e5"),
          red: get("--red", "#dc2626"),
          amber: get("--amber", "#d97706")
        };
      }

      function getMapTransform(cssW, cssH) {
        const baseScale = Math.min(cssW / MAP_WORLD_W, cssH / MAP_WORLD_H);
        const totalScale = baseScale * state.mapZoom;
        return { baseScale, totalScale };
      }

      function syncZoomReadout() {
        const el = $("zoom-readout");
        if (el) el.textContent = `${Math.round(state.mapZoom * 100)}%`;
      }

      function setMapZoom(nextZoom, anchorSx, anchorSy) {
        const canvas = $("arch-canvas");
        const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom.toFixed(4))));
        if (canvas && window.d3 && d3ZoomBehavior) {
          const factor = clamped / Math.max(0.01, state.mapZoom);
          const sel = window.d3.select(canvas);
          if (anchorSx !== undefined && anchorSy !== undefined) {
            d3ZoomBehavior.scaleBy(sel, factor, [anchorSx, anchorSy]);
          } else {
            sel.transition().duration(180).call(d3ZoomBehavior.scaleBy, factor);
          }
          return;
        }
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const cssW = rect.width || mapSizeCache.cssW || 820;
          const cssH = rect.height || mapSizeCache.cssH || 470;
          const sx = anchorSx !== undefined ? anchorSx : cssW / 2;
          const sy = anchorSy !== undefined ? anchorSy : cssH / 2;
          const { totalScale: oldScale } = getMapTransform(cssW, cssH);
          const wx = (sx - cssW / 2 - state.mapOffsetX) / oldScale + MAP_WORLD_W / 2;
          const wy = (sy - cssH / 2 - state.mapOffsetY) / oldScale + MAP_WORLD_H / 2;
          state.mapZoom = clamped;
          const { totalScale: newScale } = getMapTransform(cssW, cssH);
          state.mapOffsetX = sx - cssW / 2 - (wx - MAP_WORLD_W / 2) * newScale;
          state.mapOffsetY = sy - cssH / 2 - (wy - MAP_WORLD_H / 2) * newScale;
        } else {
          state.mapZoom = clamped;
        }
        syncZoomReadout();
        renderArchCanvas();
      }

      function stopD3Sim() {
        if (d3Sim) {
          try { d3Sim.stop(); } catch {}
          d3Sim = null;
        }
        d3SimNodesById = null;
      }

      function startD3ForceLayout(pinnedCmpId) {
        if (!window.d3 || typeof window.d3.forceSimulation !== "function") return null;
        stopD3Sim();
        const cmps = state.data.components || [];
        if (!cmps.length) return null;
        const yTargetByLayer = { Edge: 60, Application: 158, Domain: 258, Data: 358 };
        const simNodes = cmps.map((c) => ({
          id: c.id,
          layer: c.layer,
          x: Number(c.x) || MAP_WORLD_W / 2,
          y: Number(c.y) || (yTargetByLayer[c.layer] || MAP_WORLD_H / 2),
          fx: c.id === pinnedCmpId ? (Number(c.x) || MAP_WORLD_W / 2) : null,
          fy: c.id === pinnedCmpId ? (Number(c.y) || MAP_WORLD_H / 2) : null,
          ref: c
        }));
        const nodeSet = new Set(simNodes.map((n) => n.id));
        const links = [];
        for (const c of cmps) {
          for (const dep of (c.dependsOn || [])) {
            if (nodeSet.has(dep) && dep !== c.id) links.push({ source: c.id, target: dep });
          }
        }
        d3SimNodesById = new Map(simNodes.map((n) => [n.id, n]));
        d3Sim = window.d3.forceSimulation(simNodes)
          .force("link", window.d3.forceLink(links).id((d) => d.id).distance(165).strength(0.55))
          .force("charge", window.d3.forceManyBody().strength(-420))
          .force("collide", window.d3.forceCollide(NODE_W * 0.56).iterations(2))
          .force("x", window.d3.forceX(MAP_WORLD_W / 2).strength(0.08))
          .force("y", window.d3.forceY((d) => yTargetByLayer[d.layer] || MAP_WORLD_H / 2).strength(0.65))
          .alpha(pinnedCmpId ? 0.45 : 0.95)
          .alphaDecay(pinnedCmpId ? 0.04 : 0.032)
          .on("tick", () => {
            for (const n of simNodes) {
              if (n.fx == null) {
                n.ref.x = Math.round(Math.max(NODE_HW + 22, Math.min(MAP_WORLD_W - NODE_HW - 22, n.x)));
                n.ref.y = Math.round(Math.max(NODE_HH + 18, Math.min(MAP_WORLD_H - NODE_HH - 18, n.y)));
              }
            }
            renderArchCanvas();
          })
          .on("end", () => {
            markDirty(true);
            syncPromptOutput();
          });
        return d3Sim;
      }

      function stopMapLoop() {
        stopD3Sim();
        if (mapAnimId) { cancelAnimationFrame(mapAnimId); mapAnimId = 0; }
        if (mapResizeObs) { mapResizeObs.disconnect(); mapResizeObs = null; }
      }

      function renderArchCanvas(now) {
        const canvas = $("arch-canvas");
        if (!canvas) return;
        const ts = typeof now === "number" ? now : performance.now();
        const rect = canvas.getBoundingClientRect();
        const cssW = rect.width || canvas.clientWidth || 820;
        const cssH = rect.height || canvas.clientHeight || 470;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        if (mapSizeCache.cssW !== cssW || mapSizeCache.cssH !== cssH || mapSizeCache.dpr !== dpr) {
          mapSizeCache.cssW = cssW; mapSizeCache.cssH = cssH; mapSizeCache.dpr = dpr;
          canvas.width = Math.max(1, Math.round(cssW * dpr));
          canvas.height = Math.max(1, Math.round(cssH * dpr));
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const th = readCanvasTheme();
        const cmps = state.data.components || [];
        const invs = state.data.invariants || [];
        const invById = new Map(invs.map((x) => [x.id, x]));
        if (!state.selectedComponentId && cmps.length) state.selectedComponentId = cmps[0].id;
        const activeId = state.selectedComponentId;
        const blast = getBlastRadius(cmps, activeId);
        const driftCmpIds = new Set();
        for (const c of cmps) {
          if ((c.invariants || []).some((id) => invById.get(id)?.status === "drift")) driftCmpIds.add(c.id);
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);
        ctx.fillStyle = th.surface;
        ctx.fillRect(0, 0, cssW, cssH);

        const { totalScale } = getMapTransform(cssW, cssH);
        ctx.save();
        ctx.translate(cssW / 2 + state.mapOffsetX, cssH / 2 + state.mapOffsetY);
        ctx.scale(totalScale, totalScale);
        ctx.translate(-MAP_WORLD_W / 2, -MAP_WORLD_H / 2);

        // Subtle architectural dot grid in visible world bounds
        const visLeft = (-cssW / 2 - state.mapOffsetX) / totalScale + MAP_WORLD_W / 2;
        const visTop = (-cssH / 2 - state.mapOffsetY) / totalScale + MAP_WORLD_H / 2;
        const visRight = visLeft + cssW / totalScale;
        const visBottom = visTop + cssH / totalScale;
        const step = 28;
        const gx0 = Math.floor(visLeft / step) * step;
        const gy0 = Math.floor(visTop / step) * step;
        ctx.fillStyle = th.border;
        ctx.globalAlpha = th.isDark ? 0.55 : 0.7;
        for (let gx = gx0; gx <= visRight; gx += step) {
          for (let gy = gy0; gy <= visBottom; gy += step) {
            ctx.fillRect(gx - 0.7, gy - 0.7, 1.4, 1.4);
          }
        }
        ctx.globalAlpha = 1;

        // Layer swimlanes
        for (const [layer, meta] of Object.entries(LAYER_META)) {
          const [y1, y2] = meta.yBand;
          const laneDim = state.layerFilter !== "all" && state.layerFilter !== layer;
          ctx.save();
          drawRoundedRectPath(ctx, 12, y1, 796, y2 - y1, 10);
          ctx.globalAlpha = laneDim ? 0.16 : (th.isDark ? 0.52 : 0.45);
          ctx.fillStyle = th.isDark ? meta.softDark : meta.softLight;
          ctx.fill();
          ctx.globalAlpha = laneDim ? 0.14 : 0.36;
          ctx.strokeStyle = meta.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.globalAlpha = laneDim ? 0.32 : 1;
          ctx.fillStyle = meta.color;
          ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          ctx.fillText(layer.toUpperCase(), 24, y1 + 20);
          ctx.restore();
        }

        // Edges & Data-Flow Pulses
        let edgeIdx = 0;
        for (const src of cmps) {
          for (const dstId of (src.dependsOn || [])) {
            const dst = blast.cmpById.get(dstId);
            if (!dst) continue;
            const geom = computeCanvasEdge(src, dst);
            if (!geom) continue;
            const isHop1 = !!(blast.active && (src.id === blast.active.id || dst.id === blast.active.id));
            const isHop2 = !isHop1 && !!(blast.active && (
              (blast.down1.has(src.id) && (blast.down2.has(dst.id) || blast.down1.has(dst.id))) ||
              ((blast.up2.has(src.id) || blast.up1.has(src.id)) && blast.up1.has(dst.id)) ||
              (blast.up1.has(src.id) && blast.down1.has(dst.id))
            ));
            const matchesLayer = state.layerFilter === "all" || src.layer === state.layerFilter || dst.layer === state.layerFilter;
            const touchesDrift = driftCmpIds.has(src.id) || driftCmpIds.has(dst.id);

            let edgeAlpha = 0.72;
            if (!matchesLayer) edgeAlpha = 0.14;
            else if (blast.active) edgeAlpha = isHop1 ? 1.0 : isHop2 ? 0.8 : 0.16;

            const strokeColor = isHop1 ? th.accent : isHop2 ? (th.isDark ? "#94a3b8" : "#475569") : (th.isDark ? "#64748b" : "#94a3b8");
            const lineWidth = isHop1 ? 2.4 : isHop2 ? 1.85 : 1.45;

            ctx.save();
            ctx.globalAlpha = edgeAlpha;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            if (isHop2) ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(geom.sx, geom.sy);
            if (geom.kind === "quad") ctx.quadraticCurveTo(geom.cx1, geom.cy1, geom.ex, geom.ey);
            else ctx.bezierCurveTo(geom.cx1, geom.cy1, geom.cx2, geom.cy2, geom.ex, geom.ey);
            ctx.stroke();
            ctx.setLineDash([]);

            // Arrowhead
            ctx.translate(geom.ex, geom.ey);
            ctx.rotate(geom.angle);
            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.moveTo(2, 0);
            ctx.lineTo(-7, -3.6);
            ctx.lineTo(-7, 3.6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Animated Data-Flow Pulses
            if (state.mapPulses && edgeAlpha > 0.25) {
              const pulseColor = touchesDrift ? th.red : (isHop1 ? th.accent : (th.isDark ? "#38bdf8" : "#0284c7"));
              const speed = isHop1 ? 0.00052 : 0.00038;
              const baseT = (ts * speed + edgeIdx * 0.27) % 1;
              for (const offset of [0, 0.5]) {
                const pt = evalBezierPoint(geom, (baseT + offset) % 1);
                ctx.save();
                ctx.globalAlpha = edgeAlpha * 0.3;
                ctx.fillStyle = pulseColor;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isHop1 ? 6.2 : 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = edgeAlpha * 0.95;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isHop1 ? 2.8 : 2.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
            edgeIdx++;
          }
        }

        // Draw component nodes (selected last so it renders on top)
        const orderedCmps = cmps.filter((c) => c.id !== activeId).concat(cmps.filter((c) => c.id === activeId));
        for (const c of orderedCmps) {
          const meta = LAYER_META[c.layer] || LAYER_META.Application;
          const layerAccent = layerColorScale ? layerColorScale(c.layer) : meta.color;
          const x = Number(c.x) || 410;
          const y = Number(c.y) || 210;
          const isSel = c.id === activeId;
          const isHover = c.id === mapHoverId;
          const hopRole = isSel ? "selected"
            : blast.up1.has(c.id) ? "up1"
            : blast.down1.has(c.id) ? "down1"
            : blast.up2.has(c.id) ? "up2"
            : blast.down2.has(c.id) ? "down2"
            : "dim";
          const layerMismatch = state.layerFilter !== "all" && c.layer !== state.layerFilter;
          let nodeAlpha = 1;
          if (layerMismatch) nodeAlpha = 0.22;
          else if (state.layerFilter === "all" && blast.active) {
            if (hopRole === "dim") nodeAlpha = 0.24;
            else if (hopRole === "up2" || hopRole === "down2") nodeAlpha = 0.9;
          }

          const hasDrift = driftCmpIds.has(c.id);
          const queued = state.selected.has(c.id);
          const bx = x - NODE_HW, by = y - NODE_HH;

          // Pulsing Crimson Boundary-Violation Ring / Arc
          if (hasDrift) {
            const pulse = 0.5 + 0.5 * Math.sin(ts * 0.0055);
            ctx.save();
            drawRoundedRectPath(ctx, bx - 5, by - 5, NODE_W + 10, NODE_H + 10, 11);
            ctx.strokeStyle = th.red;
            ctx.lineWidth = 1.6 + pulse * 1.5;
            ctx.globalAlpha = nodeAlpha * (0.34 + pulse * 0.54);
            ctx.stroke();

            drawRoundedRectPath(ctx, bx - 8.5, by - 8.5, NODE_W + 17, NODE_H + 17, 13);
            ctx.setLineDash([28, 18]);
            ctx.lineDashOffset = -(ts * 0.045);
            ctx.lineWidth = 1.7;
            ctx.globalAlpha = nodeAlpha * (0.55 + pulse * 0.35);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.globalAlpha = nodeAlpha;
          ctx.shadowColor = isSel ? "rgba(79,70,229,0.22)" : (th.isDark ? "rgba(0,0,0,0.45)" : "rgba(15,23,42,0.08)");
          ctx.shadowBlur = isSel ? 14 : 7;
          ctx.shadowOffsetY = isSel ? 3 : 2;
          drawRoundedRectPath(ctx, bx, by, NODE_W, NODE_H, 8);
          ctx.fillStyle = th.isDark ? "#131824" : th.surface;
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = nodeAlpha;
          drawRoundedRectPath(ctx, bx, by, NODE_W, NODE_H, 8);
          ctx.strokeStyle = isSel ? th.accent : isHover ? th.accent : (hopRole === "up1" || hopRole === "down1") ? meta.stroke : meta.stroke;
          ctx.lineWidth = isSel ? 2.5 : isHover ? 2.0 : (hopRole === "up1" || hopRole === "down1") ? 1.9 : 1.35;
          if (hopRole === "up2" || hopRole === "down2") ctx.setLineDash([5, 3]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Left layer color bar clipped to card
          ctx.save();
          drawRoundedRectPath(ctx, bx, by, NODE_W, NODE_H, 8);
          ctx.clip();
          ctx.fillStyle = layerAccent;
          ctx.fillRect(bx, by, 5, NODE_H);
          ctx.restore();

          // Component title & id
          const label = c.name.length > 21 ? c.name.slice(0, 20) + "…" : c.name;
          ctx.fillStyle = th.text;
          ctx.font = "700 12.5px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          ctx.fillText(label, bx + 14, y - 4);

          ctx.fillStyle = th.muted;
          ctx.font = "500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillText(`${c.id}${queued ? " · queued" : ""}`, bx + 14, y + 14);

          // Hop / Drift corner tag
          if (hasDrift && nodeAlpha > 0.35) {
            ctx.fillStyle = th.red;
            drawRoundedRectPath(ctx, bx + NODE_W - 44, by - 7, 38, 14, 7);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.textAlign = "center";
            ctx.fillText("DRIFT", bx + NODE_W - 25, by + 3);
          } else if (blast.active && (hopRole === "up1" || hopRole === "down1" || hopRole === "up2" || hopRole === "down2")) {
            const hopLabel = hopRole === "up1" ? "↑ 1-hop" : hopRole === "down1" ? "↓ 1-hop" : hopRole === "up2" ? "↑ 2-hop" : "↓ 2-hop";
            ctx.fillStyle = (hopRole === "up1" || hopRole === "down1") ? th.accent : th.muted;
            drawRoundedRectPath(ctx, bx + NODE_W - 50, by - 7, 44, 14, 7);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.font = "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.textAlign = "center";
            ctx.fillText(hopLabel, bx + NODE_W - 28, by + 3);
          }
          ctx.restore();
        }

        ctx.restore();
      }

      function initArchCanvas() {
        stopMapLoop();
        const canvas = $("arch-canvas");
        if (!canvas) return;
        let drag = null;

        const toWorld = (clientX, clientY) => {
          const rect = canvas.getBoundingClientRect();
          const sx = clientX - rect.left;
          const sy = clientY - rect.top;
          const cssW = rect.width || 820, cssH = rect.height || 470;
          const { totalScale } = getMapTransform(cssW, cssH);
          const wx = (sx - cssW / 2 - state.mapOffsetX) / totalScale + MAP_WORLD_W / 2;
          const wy = (sy - cssH / 2 - state.mapOffsetY) / totalScale + MAP_WORLD_H / 2;
          return { sx, sy, wx, wy };
        };

        const hitTest = (wx, wy) => {
          const cmps = state.data.components || [];
          const ordered = cmps.filter((c) => c.id === state.selectedComponentId).concat(cmps.filter((c) => c.id !== state.selectedComponentId).reverse());
          for (const c of ordered) {
            const cx = Number(c.x) || 410, cy = Number(c.y) || 210;
            if (Math.abs(wx - cx) <= NODE_HW && Math.abs(wy - cy) <= NODE_HH) return c;
          }
          return null;
        };

        // Attach D3 zoom & background pan while leaving node hits free for node drag
        if (window.d3 && typeof window.d3.zoom === "function") {
          const rect0 = canvas.getBoundingClientRect();
          const w0 = rect0.width || canvas.clientWidth || 820;
          const h0 = rect0.height || canvas.clientHeight || 470;
          d3ZoomBehavior = window.d3.zoom()
            .scaleExtent([MIN_ZOOM, MAX_ZOOM])
            .filter((ev) => {
              if (ev.type === "wheel") return true;
              if (ev.button && ev.button !== 0) return false;
              const pt = toWorld(ev.clientX, ev.clientY);
              return !hitTest(pt.wx, pt.wy);
            })
            .on("zoom", (ev) => {
              const r = canvas.getBoundingClientRect();
              const cw = r.width || mapSizeCache.cssW || 820;
              const ch = r.height || mapSizeCache.cssH || 470;
              state.mapZoom = ev.transform.k;
              state.mapOffsetX = ev.transform.x - cw / 2;
              state.mapOffsetY = ev.transform.y - ch / 2;
              syncZoomReadout();
              renderArchCanvas();
            });
          const sel = window.d3.select(canvas);
          sel.call(d3ZoomBehavior);
          sel.call(
            d3ZoomBehavior.transform,
            window.d3.zoomIdentity.translate(w0 / 2 + state.mapOffsetX, h0 / 2 + state.mapOffsetY).scale(state.mapZoom)
          );
        }

        canvas.onpointerdown = (e) => {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          const pt = toWorld(e.clientX, e.clientY);
          const hit = hitTest(pt.wx, pt.wy);
          if (!hit) return; // empty canvas pan owned by d3.zoom
          e.preventDefault();
          try { canvas.setPointerCapture(e.pointerId); } catch {}
          if (state.liveSprings) {
            startD3ForceLayout(hit.id);
            if (d3Sim) d3Sim.alphaTarget(0.28).restart();
          }
          drag = {
            pointerId: e.pointerId,
            mode: "node",
            cmp: hit,
            startSx: pt.sx, startSy: pt.sy,
            startWx: pt.wx, startWy: pt.wy,
            origX: Number(hit.x) || 410,
            origY: Number(hit.y) || 210,
            moved: false
          };
        };

        canvas.onpointermove = (e) => {
          const pt = toWorld(e.clientX, e.clientY);
          if (!drag) {
            const hit = hitTest(pt.wx, pt.wy);
            const nextHover = hit ? hit.id : null;
            if (nextHover !== mapHoverId) {
              mapHoverId = nextHover;
              canvas.classList.toggle("hovering-node", !!mapHoverId);
              renderArchCanvas();
            }
            return;
          }
          if (drag.pointerId !== e.pointerId) return;
          if (Math.hypot(pt.sx - drag.startSx, pt.sy - drag.startSy) > 4) drag.moved = true;
          if (!drag.moved) return;

          if (drag.mode === "node" && drag.cmp) {
            canvas.classList.add("dragging");
            drag.cmp.x = Math.round(drag.origX + (pt.wx - drag.startWx));
            drag.cmp.y = Math.round(drag.origY + (pt.wy - drag.startWy));
            if (state.liveSprings && d3SimNodesById) {
              const sn = d3SimNodesById.get(drag.cmp.id);
              if (sn) { sn.fx = drag.cmp.x; sn.fy = drag.cmp.y; }
              if (d3Sim) d3Sim.alphaTarget(0.28).restart();
            }
            renderArchCanvas();
          }
        };

        const finishDrag = (e) => {
          if (!drag || drag.pointerId !== e.pointerId) return;
          try { canvas.releasePointerCapture(e.pointerId); } catch {}
          canvas.classList.remove("dragging", "panning");
          if (state.liveSprings && d3Sim) {
            if (d3SimNodesById && drag.cmp) {
              const sn = d3SimNodesById.get(drag.cmp.id);
              if (sn) { sn.fx = null; sn.fy = null; }
            }
            d3Sim.alphaTarget(0);
          }
          if (drag.mode === "node" && drag.cmp) {
            if (drag.moved) {
              state.selectedComponentId = drag.cmp.id;
              markDirty(true);
              syncUrlHash();
              renderComponentDetail();
              syncPromptOutput();
            } else {
              state.selectedComponentId = drag.cmp.id;
              syncUrlHash();
              renderComponentDetail();
              renderArchCanvas();
            }
          }
          drag = null;
        };

        canvas.onpointerup = finishDrag;
        canvas.onpointercancel = finishDrag;
        canvas.onpointerleave = () => {
          if (!drag && mapHoverId) {
            mapHoverId = null;
            canvas.classList.remove("hovering-node");
            renderArchCanvas();
          }
        };

        if (!window.d3) {
          canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
            setMapZoom(state.mapZoom * factor, sx, sy);
          }, { passive: false });
        }

        if (typeof ResizeObserver === "function") {
          mapResizeObs = new ResizeObserver(() => renderArchCanvas());
          mapResizeObs.observe(canvas);
        }

        const tick = (now) => {
          if (state.tab !== "map" || !canvas.isConnected) { stopD3Sim(); mapAnimId = 0; return; }
          renderArchCanvas(now);
          mapAnimId = requestAnimationFrame(tick);
        };
        renderArchCanvas(performance.now());
        mapAnimId = requestAnimationFrame(tick);
      }

      function renderComponentDetail() {
        const host = $("cmp-inspector-host");
        if (!host) return;
        const cmps = state.data.components || [];
        const invs = state.data.invariants || [];
        const cmp = cmps.find((c) => c.id === state.selectedComponentId) || cmps[0];
        if (!cmp) { host.innerHTML = `<div class="panel panel-pad" style="color:var(--faint);">No components defined.</div>`; return; }
        const queued = state.selected.has(cmp.id);
        const lMeta = LAYER_META[cmp.layer] || LAYER_META.Application;
        const cmpInvs = (cmp.invariants || []).map((id) => invs.find((x) => x.id === id) || { id, rule: "Linked invariant", status: "unknown" });
        const blast = getBlastRadius(cmps, cmp.id);
        const hasDrift = cmpInvs.some((inv) => inv.status === "drift");

        host.innerHTML = `
          <div class="panel panel-pad">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <span class="pill" style="border-color:${lMeta.stroke};color:${lMeta.color};">${esc(cmp.layer)}</span>
                <span class="pill pill-mono">${esc(cmp.id)}</span>
                ${hasDrift ? `<span class="pill pill-red">Drift Alert</span>` : ""}
              </div>
              <button class="btn btn-sm ${queued ? "btn-accent" : ""}" data-toggle-queue="${esc(cmp.id)}">${queued ? "✓ Queued" : "+ Queue"}</button>
            </div>
            <h2 style="margin:0 0 4px;font-size:15.5px;">${esc(cmp.name)}</h2>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <span class="pill pill-mono">${esc(cmp.path)}</span>
              ${cmp.owner ? `<span class="pill">Owner: ${esc(cmp.owner)}</span>` : ""}
            </div>
            <p style="margin:0;color:var(--muted);font-size:13px;">${esc(cmp.description)}</p>
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:10px;">
              <span class="pill pill-accent">1-hop: ${blast.up1.size} up · ${blast.down1.size} down</span>
              <span class="pill">2-hop: ${blast.up2.size} up · ${blast.down2.size} down</span>
            </div>

            <div class="insp-block">
              <div class="insp-lbl">Depends On (${(cmp.dependsOn || []).length})</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${(cmp.dependsOn || []).map((depId) => {
                  const target = cmps.find((x) => x.id === depId);
                  return target
                    ? `<button type="button" class="chain-btn" data-select-cmp="${esc(depId)}">→ ${esc(target.name)}</button>`
                    : `<span class="pill pill-mono">${esc(depId)}</span>`;
                }).join("") || `<span style="font-size:12px;color:var(--faint);">Leaf tier (no internal dependencies)</span>`}
              </div>
            </div>

            <div class="insp-block">
              <div class="insp-lbl">Allowed Callers (${(cmp.allowedCallers || []).length})</div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;">
                ${(cmp.allowedCallers || []).map((callerId) => {
                  const target = cmps.find((x) => x.id === callerId);
                  return target
                    ? `<button type="button" class="pill pill-mono pill-btn" data-select-cmp="${esc(callerId)}">${esc(callerId)}</button>`
                    : `<span class="pill pill-mono">${esc(callerId)}</span>`;
                }).join("") || `<span style="font-size:12px;color:var(--faint);">None listed</span>`}
              </div>
            </div>

            <div class="insp-block">
              <div class="insp-lbl">Bound Invariants (${cmpInvs.length})</div>
              <div style="display:grid;gap:6px;">
                ${cmpInvs.map((inv) => `
                  <div style="padding:7px 9px;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);font-size:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:2px;">
                      <span style="font-family:var(--font-mono);font-weight:650;">${esc(inv.id)}</span>
                      <span class="pill ${inv.status === "enforced" ? "pill-green" : inv.status === "drift" ? "pill-red" : "pill-amber"}">${esc(inv.status)}</span>
                    </div>
                    <div style="color:var(--muted);">${esc(inv.rule)}</div>
                  </div>
                `).join("") || `<span style="font-size:12px;color:var(--faint);">No invariants linked.</span>`}
              </div>
            </div>
          </div>
        `;
      }

      function renderMain() {
        if (state.tab !== "map") stopMapLoop();
        const d = state.data;
        const host = $("main-host");
        host.classList.toggle("full-bleed", state.tab === "adrs");
        const adrs = d.adrs || [];
        const cmps = d.components || [];
        const invs = d.invariants || [];
        const glossary = d.glossary || [];

        if (state.tab === "overview") {
          $("view-title").textContent = "Overview";
          const accepted = adrs.filter((a) => a.status === "accepted").length;
          const proposed = adrs.filter((a) => a.status === "proposed");
          const dueReview = adrs.filter((a) => getAdrReviewState(a).due);
          const enforcedInv = invs.filter((i) => i.status === "enforced").length;
          const driftInv = invs.filter((i) => i.status === "drift").length;

          host.innerHTML = `
            <div class="metric-strip">
              <div class="metric-cell"><div class="metric-lbl">Accepted ADRs</div><div class="metric-val" style="color:var(--green);">${accepted}</div><div class="metric-sub">Of ${adrs.length} recorded decisions</div></div>
              <div class="metric-cell"><div class="metric-lbl">Proposed / Due Review</div><div class="metric-val" style="color:var(--amber);">${proposed.length + dueReview.length}</div><div class="metric-sub">${proposed.length} proposed · ${dueReview.length} review alerts</div></div>
              <div class="metric-cell"><div class="metric-lbl">Architecture Components</div><div class="metric-val" style="color:var(--accent);">${cmps.length}</div><div class="metric-sub">Across 4 boundary layers</div></div>
              <div class="metric-cell"><div class="metric-lbl">Enforced vs Drift</div><div class="metric-val" style="color:${driftInv ? "var(--red)" : "var(--green)"};">${enforcedInv} / ${driftInv}</div><div class="metric-sub">${invs.length} architectural invariants</div></div>
            </div>

            <div class="panel panel-pad" style="margin-bottom:16px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                <div>
                  <h2 style="margin:0;font-size:16px;">${esc(d.project.name || "Project")} — Architecture Ledger</h2>
                  <p style="margin:4px 0 0;color:var(--muted);">${esc(d.project.subtitle || "")}</p>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm" id="btn-ov-adrs">Browse ADRs →</button>
                  <button class="btn btn-sm" id="btn-ov-map">Open Component Map →</button>
                  <button class="btn btn-accent btn-sm" id="btn-ov-audit">✦ Run Drift Audit</button>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <div class="panel panel-pad">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);margin-bottom:8px;">ADR Review &amp; Approval Alerts (${dueReview.length + proposed.length})</div>
                <div style="display:grid;gap:8px;">
                  ${dueReview.map((a) => {
                    const rev = getAdrReviewState(a);
                    return `
                      <div style="padding:9px 11px;border:1px solid rgba(217,119,6,0.35);border-radius:6px;background:var(--amber-soft);display:flex;justify-content:space-between;gap:8px;align-items:center;">
                        <div style="min-width:0;">
                          <div style="font-weight:650;">${esc(a.id)} · ${esc(a.title)}</div>
                          <div style="font-size:12px;color:var(--amber);">${rev.overdue ? "Overdue review" : "Due soon"} (${esc(a.reviewBy)})</div>
                        </div>
                        <button class="btn btn-sm" data-jump-adr="${esc(a.id)}">Inspect</button>
                      </div>
                    `;
                  }).join("")}
                  ${proposed.map((a) => `
                    <div style="padding:9px 11px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);display:flex;justify-content:space-between;gap:8px;align-items:center;">
                      <div style="min-width:0;">
                        <div style="font-weight:650;">${esc(a.id)} · ${esc(a.title)}</div>
                        <div style="font-size:12px;color:var(--muted);">Proposed (${esc(a.date)}) — awaiting acceptance</div>
                      </div>
                      <button class="btn btn-sm" data-jump-adr="${esc(a.id)}">Review</button>
                    </div>
                  `).join("")}
                  ${(!dueReview.length && !proposed.length) ? `<div style="color:var(--green);">All accepted ADRs are current and within review windows.</div>` : ""}
                </div>
              </div>

              <div class="panel panel-pad">
                <div style="font-size:11.5px;font-weight:700;text-transform:uppercase;color:var(--faint);margin-bottom:8px;">Invariant Status &amp; Layer Snapshot</div>
                <div style="display:grid;gap:8px;">
                  ${invs.filter((x) => x.status !== "enforced").map((inv) => `
                    <div style="padding:9px 11px;border:1px solid ${inv.status === "drift" ? "rgba(220,38,38,0.35)" : "var(--border)"};border-radius:6px;background:${inv.status === "drift" ? "var(--red-soft)" : "var(--surface-2)"};">
                      <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
                        <span style="font-family:var(--font-mono);font-weight:700;">${esc(inv.id)}</span>
                        <span class="pill ${inv.status === "drift" ? "pill-red" : "pill-amber"}">${esc(inv.status)}</span>
                      </div>
                      <div style="font-size:12.5px;">${esc(inv.rule)}</div>
                    </div>
                  `).join("")}
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;">
                    ${["Edge","Application","Domain","Data"].map((layer) => {
                      const cnt = cmps.filter((c) => c.layer === layer).length;
                      return `<button type="button" class="pill pill-btn" data-jump-layer="${layer}">${layer}: ${cnt}</button>`;
                    }).join("")}
                  </div>
                </div>
              </div>
            </div>
          `;
          $("btn-ov-adrs").onclick = () => setTab("adrs");
          $("btn-ov-map").onclick = () => setTab("map");
          $("btn-ov-audit").onclick = () => { state.promptMode = "drift-audit"; openStudio(true); };
        } else if (state.tab === "adrs") {
          $("view-title").textContent = "ADRs";
          host.innerHTML = `
            <div class="split-layout">
              <div class="split-master">
                <div class="status-tabs" id="adr-pills">
                  ${[["all","All"],["accepted","Accepted"],["proposed","Proposed"],["superseded","Superseded"],["deprecated","Deprecated"]].map(([k,l]) => `<button class="seg-tab ${state.adrFilter === k ? "active" : ""}" data-adr-status="${k}">${l}</button>`).join("")}
                </div>
                <div class="filter-strip">
                  <input id="adr-search" class="input" style="flex:1;min-width:180px;" placeholder="Filter ADRs by ID, title, area, or file path…" value="${esc(state.adrSearch)}" />
                  <button class="btn btn-sm" id="btn-density">Density: ${state.density === "compact" ? "Compact" : "Comfortable"}</button>
                </div>
                <div class="rows-host" id="adr-rows-host"></div>
              </div>
              <aside class="inspector" id="adr-inspector-host"></aside>
            </div>
          `;
          renderAdrRowsOnly();
          renderAdrInspector();
          $("adr-search").oninput = (e) => { state.adrSearch = e.target.value; renderAdrRowsOnly(); renderAdrInspector(); };
          $("btn-density").onclick = (e) => { state._densityTouched = true; state.density = state.density === "compact" ? "comfortable" : "compact"; e.target.textContent = "Density: " + (state.density === "compact" ? "Compact" : "Comfortable"); renderAdrRowsOnly(); };
          $("adr-pills").onclick = (e) => {
            const b = e.target.closest("[data-adr-status]");
            if (!b) return;
            state.adrFilter = b.dataset.adrStatus;
            $("adr-pills").querySelectorAll("[data-adr-status]").forEach((x) => x.classList.toggle("active", x === b));
            renderAdrRowsOnly();
            renderAdrInspector();
          };
        } else if (state.tab === "map") {
          $("view-title").textContent = "Component Map";
          host.innerHTML = `
            <div class="map-layout">
              <div class="canvas-wrap">
                <div class="canvas-toolbar">
                  <div class="canvas-tb-row">
                    <div class="canvas-tb-group" id="layer-pills">
                      ${["all","Edge","Application","Domain","Data"].map((l) => `<button type="button" class="seg-tab ${state.layerFilter === l ? "active" : ""}" data-layer="${l}">${l === "all" ? "All Layers" : l}</button>`).join("")}
                    </div>
                    <div class="canvas-tb-group">
                      <button type="button" class="btn btn-sm" id="btn-d3-layout" title="Relax component positions with D3 forceSimulation">⚡ D3 Auto-Layout</button>
                      <button type="button" class="seg-tab ${state.liveSprings ? "active" : ""}" id="btn-toggle-springs" aria-pressed="${state.liveSprings ? "true" : "false"}">🧲 Live Springs</button>
                      <button type="button" class="seg-tab ${state.mapPulses ? "active" : ""}" id="btn-toggle-pulses" aria-pressed="${state.mapPulses ? "true" : "false"}">⚡ Pulses</button>
                      <button type="button" class="btn btn-sm" id="btn-zoom-out" title="Zoom out">−</button>
                      <span class="pill pill-mono" id="zoom-readout">${Math.round(state.mapZoom * 100)}%</span>
                      <button type="button" class="btn btn-sm" id="btn-zoom-in" title="Zoom in">🔍 +</button>
                      <button type="button" class="btn btn-sm" id="btn-zoom-reset" title="Reset pan and zoom">Reset View</button>
                    </div>
                  </div>
                  <div class="canvas-hint-row">
                    <span>Drag nodes · Drag empty space to pan · Wheel to zoom</span>
                    <span class="canvas-legend">
                      <span><span style="color:var(--accent);">●</span> 1-hop</span>
                      <span><span style="color:var(--muted);">◌</span> 2-hop</span>
                      <span><span style="color:var(--red);">◉</span> Drift violation</span>
                    </span>
                  </div>
                </div>
                <canvas id="arch-canvas" class="arch-canvas" role="img" aria-label="Interactive 2D architecture component and dependency canvas"></canvas>
              </div>
              <aside id="cmp-inspector-host"></aside>
            </div>
          `;
          initArchCanvas();
          renderComponentDetail();
          $("layer-pills").onclick = (e) => {
            const b = e.target.closest("[data-layer]");
            if (!b) return;
            state.layerFilter = b.dataset.layer;
            $("layer-pills").querySelectorAll("[data-layer]").forEach((x) => x.classList.toggle("active", x === b));
            renderArchCanvas();
          };
          $("btn-d3-layout").onclick = () => {
            startD3ForceLayout(null);
            toast("Running D3 forceSimulation layout across layer swimlanes");
          };
          $("btn-toggle-springs").onclick = (e) => {
            state.liveSprings = !state.liveSprings;
            e.currentTarget.classList.toggle("active", state.liveSprings);
            e.currentTarget.setAttribute("aria-pressed", state.liveSprings ? "true" : "false");
            if (!state.liveSprings) stopD3Sim();
            toast(state.liveSprings ? "D3 Live Springs ON — drag any node to flex neighbors" : "Live Springs OFF — pin coordinates freely");
          };
          $("btn-toggle-pulses").onclick = (e) => {
            state.mapPulses = !state.mapPulses;
            e.currentTarget.classList.toggle("active", state.mapPulses);
            e.currentTarget.setAttribute("aria-pressed", state.mapPulses ? "true" : "false");
            renderArchCanvas();
          };
          $("btn-zoom-in").onclick = () => setMapZoom(state.mapZoom * 1.15);
          $("btn-zoom-out").onclick = () => setMapZoom(state.mapZoom / 1.15);
          $("btn-zoom-reset").onclick = () => {
            const canvas = $("arch-canvas");
            if (canvas && window.d3 && d3ZoomBehavior) {
              const r = canvas.getBoundingClientRect();
              const cw = r.width || mapSizeCache.cssW || 820;
              const ch = r.height || mapSizeCache.cssH || 470;
              window.d3.select(canvas).transition().duration(220).call(
                d3ZoomBehavior.transform,
                window.d3.zoomIdentity.translate(cw / 2, ch / 2).scale(1)
              );
              return;
            }
            state.mapZoom = 1;
            state.mapOffsetX = 0;
            state.mapOffsetY = 0;
            syncZoomReadout();
            renderArchCanvas();
          };
        } else if (state.tab === "glossary") {
          $("view-title").textContent = "Invariants & Glossary";
          const q = state.glossarySearch.trim().toLowerCase();
          const filteredGlossary = glossary.filter((g) => !q || [g.term, g.livesIn, g.summary, (g.relatedAdrs || []).join(" ")].join(" ").toLowerCase().includes(q));

          host.innerHTML = `
            <div style="margin-bottom:20px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
                <h2 style="margin:0;font-size:15.5px;">Architectural Invariants (${invs.length})</h2>
                <button class="btn btn-sm" id="btn-gls-audit">✦ Audit Invariants</button>
              </div>
              <div style="display:grid;gap:10px;">
                ${invs.map((inv) => `
                  <div class="panel panel-pad" style="border-left:3px solid ${inv.status === "drift" ? "var(--red)" : inv.status === "enforced" ? "var(--green)" : "var(--amber)"};">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                        <span class="pill pill-mono">${esc(inv.id)}</span>
                        <span class="pill ${inv.severity === "must" ? "pill-accent" : ""}">${esc(inv.severity)}</span>
                        <strong>${esc(inv.rule)}</strong>
                      </div>
                      <select class="select" data-inv-status="${esc(inv.id)}" style="padding:2px 8px;font-size:12px;">
                        ${["enforced","drift","unknown"].map((s) => `<option value="${s}" ${inv.status === s ? "selected" : ""}>${s}</option>`).join("")}
                      </select>
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:12px;color:var(--muted);margin-bottom:7px;">
                      <span><strong>Enforced by:</strong> ${esc(inv.enforcedBy || "—")}</span>
                      <span>·</span>
                      <span><strong>Scope:</strong> <code>${esc(inv.scope || "*")}</code></span>
                    </div>
                    <input class="input" style="width:100%;" data-inv-note="${esc(inv.id)}" value="${esc(inv.note || "")}" placeholder="Add verification note or drift location…" />
                  </div>
                `).join("")}
              </div>
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                <h2 style="margin:0;font-size:15.5px;">Where does X live? — Codebase Glossary (${filteredGlossary.length}/${glossary.length})</h2>
                <input id="glossary-search" class="input" style="min-width:260px;" placeholder="Search term, file path, or ADR…" value="${esc(state.glossarySearch)}" />
              </div>
              <div class="glossary-grid" id="glossary-cards">
                ${filteredGlossary.map((g) => `
                  <div class="panel panel-pad" style="display:grid;gap:6px;align-content:start;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <strong style="font-size:14px;">${esc(g.term)}</strong>
                      <span class="pill pill-mono">${esc(g.id)}</span>
                    </div>
                    <div class="pill pill-mono" style="justify-self:start;max-width:100%;overflow:hidden;text-overflow:ellipsis;">${esc(g.livesIn)}</div>
                    <p style="margin:0;font-size:12.5px;color:var(--muted);">${esc(g.summary)}</p>
                    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:2px;">
                      ${(g.relatedAdrs || []).map((adrId) => `<button type="button" class="chain-btn" data-jump-adr="${esc(adrId)}">${esc(adrId)}</button>`).join("")}
                    </div>
                  </div>
                `).join("") || `<div class="panel panel-pad" style="color:var(--faint);">No glossary entries match "${esc(state.glossarySearch)}".</div>`}
              </div>
            </div>
          `;
          $("btn-gls-audit").onclick = () => { state.promptMode = "drift-audit"; openStudio(true); };
          $("glossary-search").oninput = (e) => {
            state.glossarySearch = e.target.value;
            const pos = e.target.selectionStart;
            renderMain();
            const inp = $("glossary-search");
            if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
          };
        } else if (state.tab === "schema") {
          $("view-title").textContent = "Schema & Theme";
          const ui = mergedUi();
          const valCmd = `node -e 'const fs=require("fs"),r=fs.readFileSync("adr-atlas.js","utf8"); JSON.parse(r.replace(/^\\s*\\(window\\.__AGENT_SLATES__\\s*\\|\\|=\\s*\\{\\}\\)\\[[^\\]]+\\]\\s*=\\s*/,"").replace(/;\\s*$/,"")); console.log("adr-atlas.js valid");'`;
          host.innerHTML = `
            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h2 style="margin:0;font-size:15.5px;">Theme &amp; Identity Customizer (<code>project.ui</code>)</h2>
                  <p style="margin:3px 0 0;font-size:12.5px;color:var(--muted);">Customize colors, tint, default mode, and density per project.</p>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-sm" id="btn-copy-ui-json">Copy project.ui JSON</button>
                  <button class="btn btn-accent btn-sm" id="btn-save-ui-js">💾 Save adr-atlas.js</button>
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
                <div><div class="insp-lbl">Sidebar Color</div><div style="display:flex;gap:5px;"><input id="ui-sidebar" type="color" class="input" style="flex:1;height:34px;padding:2px;" value="${esc(/^#[0-9a-f]{6}$/i.test(ui.sidebarColor || ui.headerColor || "") ? (ui.sidebarColor || ui.headerColor) : "#14161f")}" /><button class="btn btn-sm" id="btn-sb-neutral">Neutral</button></div></div>
              </div>
              <pre class="code-box" id="ui-json-preview"></pre>
            </div>
            <div class="panel panel-pad" style="margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                <div><h2 style="margin:0;font-size:15.5px;">Manifest (Spec v${esc(MANIFEST.specVersion)})</h2><div style="font-size:12px;color:var(--muted);">Activation: <code>${esc(MANIFEST.activation)}</code> · Version: <code>v${esc(MANIFEST.version)}</code></div></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="btn btn-sm" id="btn-schema-remix">✨ Remix with AI</button>
                  <button class="btn btn-sm" id="btn-schema-install">Copy Install Prompt</button>
                </div>
              </div>
              <pre class="code-box">${esc(JSON.stringify(MANIFEST, null, 2))}</pre>
            </div>
            <div class="panel panel-pad" style="margin-bottom:14px;">
              <h2 style="margin:0 0 6px;font-size:15.5px;">Data Schema Preview (<code>adr-atlas.js</code>)</h2>
              <pre class="code-box" style="max-height:260px;">${esc(JSON.stringify({ schemaVersion: d.schemaVersion, project: d.project, counts: { adrs: adrs.length, components: cmps.length, invariants: invs.length, glossary: glossary.length } }, null, 2))}</pre>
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
          $("btn-schema-remix").onclick = () => copyText(buildRemixPrompt(), "Remix / Direct-Edit prompt copied");
          $("btn-schema-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
        }
      }

      function buildInstallPrompt() {
        return `Read \`adr-atlas.html\` (\`<script id="llm-install-instructions">\`) and follow \`## INSTALL\` completely for this repo: inspect existing ADRs/docs, component boundaries, invariants, and glossary terms, create \`adr-atlas.js\`, patch \`AGENTS.md\`, validate JSON, and return a clickable \`file://\` link.`;
      }
      function buildRemixPrompt() {
        const vList = Array.isArray(MANIFEST.vendor) && MANIFEST.vendor.length
          ? MANIFEST.vendor.map((v) => `${v.name}@${v.version} (window.${v.global || v.name})`).join(", ")
          : "none";
        return [
          `I'm sharing \`${MANIFEST.id}.html\` (Agent Slates Spec v${MANIFEST.specVersion}, v${MANIFEST.version}). Help me customize this standalone HTML file directly without requiring \`src/\` or build tools.`,
          ``,
          `## Direct-Edit Guide`,
          `1. Preserve strict offline CSP (\`connect-src 'none'\`) and \`#agent-slate-manifest\`.`,
          `2. Vendored library available: ${vList}.`,
          `3. Skip lines inside \`<!-- agent-slate:vendor:start --> ... <!-- agent-slate:vendor:end -->\` (read-only SHA-256 verified bundle).`,
          `4. Edit styles inside \`agent-slate:styles:start..end\`, layout inside \`agent-slate:body:start..end\`, and behavior inside \`agent-slate:app:start..end\`.`,
          ``,
          `## Changes I Want`,
          `- [Describe visual, layout, or graph tweaks here]`
        ].join("\n");
      }

      function compilePrompt() {
        const d = state.data;
        const adrs = d.adrs || [];
        const cmps = d.components || [];
        const invs = d.invariants || [];
        const selAdrs = state.selected.size ? adrs.filter((a) => state.selected.has(a.id)) : adrs;
        const selCmps = state.selected.size ? cmps.filter((c) => state.selected.has(c.id)) : cmps;
        const dueAdrs = adrs.filter((a) => a.status === "proposed" || getAdrReviewState(a).due);
        const lines = [];

        if (state.promptMode === "chat-app") {
          lines.push(`# ${d.project.name || "Project"} — Architecture & ADR Atlas (ChatGPT / Claude Desktop)`, "");
          lines.push("Review the ADRs, component boundaries, and invariants below. I am using a browser app without filesystem access.");
          lines.push("1. Summarize drift risks, missing invariants, or ADR updates needed.");
          lines.push("2. End with ONE fenced `json` code block containing updated `adrs`, `components`, `invariants`, or `glossary` entries (preserving `id`s) so I can click **Paste AI Reply**.");
          if (state.extraNote.trim()) lines.push("", "## Notes", state.extraNote.trim());
          lines.push("", "## Architecture Snapshot (JSON)", "```json", JSON.stringify({ adrs: selAdrs, components: selCmps, invariants: state.includeInvariants ? invs : [] }, null, 2), "```");
          return lines.join("\n");
        }

        if (state.promptMode === "drift-audit") {
          lines.push(`# Architecture Drift Audit — ${d.project.name || "Project"}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Atlas ledger: \`adr-atlas.js\``, "");
          lines.push("## Audit Instructions");
          lines.push("1. Inspect the codebase paths listed below and verify whether actual imports, runtime boundaries, and schemas still match the recorded ADRs and component `allowedCallers` / `dependsOn`.");
          lines.push("2. Flag any boundary violations, stale `reviewBy` ADRs, or undocumented modules.");
          lines.push("3. Update `invariants[].status` (`enforced` | `drift` | `unknown`), `adrs[].humanNote`, and `glossary[]` in `adr-atlas.js`, then run the validation command from `adr-atlas.html`.");
        } else if (state.promptMode === "draft-adr") {
          lines.push(`# Draft New ADR — ${d.project.name || "Project"}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Atlas ledger: \`adr-atlas.js\``, "");
          lines.push("## Instructions");
          lines.push("1. Inspect the existing ADRs and component boundaries below to avoid contradicting accepted invariants (or explicitly set `supersedes` if replacing an older ADR).");
          lines.push("2. Propose a new `ADR-XXX` (`status: \"proposed\"`) with concrete `context`, `decision`, `consequences`, `files[]`, and any new `invariants[]` / `glossary[]` entries in `adr-atlas.js`.");
        } else if (state.promptMode === "refresh-atlas") {
          lines.push(`# Refresh Architecture & ADR Atlas — ${d.project.name || "Project"}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Atlas ledger: \`adr-atlas.js\``, "");
          lines.push("## Instructions");
          lines.push("1. Scan recent repo changes, new packages, moved files, and newly merged RFCs/ADRs.");
          lines.push("2. Update `components[]`, `adrs[].files`, `glossary[].livesIn`, and `project.updatedAt` in `adr-atlas.js` without resetting existing `humanNote` or `note` fields.");
        } else {
          lines.push(`# Single-Agent Architecture Remediation — ${d.project.name || "Project"}`, "", `Workspace root: \`${d.project.workspaceRoot || "."}\``, `Atlas ledger: \`adr-atlas.js\``, "");
          lines.push("## Instructions");
          lines.push("1. Remediate the queued ADRs / component boundary issues and `drift` invariants below.");
          lines.push("2. Add/run focused boundary or integration tests, then mark resolved items in `adr-atlas.js` and validate JSON.");
        }

        if (state.extraNote.trim()) lines.push("", "## Focus / Constraints", state.extraNote.trim());

        if (selAdrs.length) {
          lines.push("", `## ADRs in Scope (${selAdrs.length})`);
          selAdrs.forEach((a) => {
            const chain = [a.supersedes ? `supersedes ${a.supersedes}` : "", a.supersededBy ? `supersededBy ${a.supersededBy}` : ""].filter(Boolean).join(", ");
            lines.push("", `### ${a.id} [${a.status}] — ${a.title}`);
            lines.push(`- **Area / Owner:** ${a.area || "—"} · ${a.owner || "—"}${chain ? ` (${chain})` : ""}`);
            lines.push(`- **Decision:** ${a.decision}`);
            if ((a.files || []).length) lines.push(`- **Files:** ${a.files.map((f) => "`" + f + "`").join(", ")}`);
            if (a.humanNote) lines.push(`- **Human Note:** ${a.humanNote}`);
          });
        }

        if (selCmps.length) {
          lines.push("", `## Components in Scope (${selCmps.length})`);
          selCmps.forEach((c) => {
            lines.push(`- **${c.name}** (\`${c.id}\`, layer \`${c.layer}\`, \`${c.path}\`): dependsOn [${(c.dependsOn || []).join(", ") || "none"}], allowedCallers [${(c.allowedCallers || []).join(", ") || "none"}]`);
          });
        }

        if (state.includeInvariants) {
          if (dueAdrs.length) {
            lines.push("", `## Proposed / Due-Review ADRs (${dueAdrs.length})`);
            dueAdrs.forEach((a) => lines.push(`- **${a.id} [${a.status}]:** ${a.title}${a.reviewBy ? ` (reviewBy ${a.reviewBy})` : ""}`));
          }
          if (invs.length) {
            lines.push("", `## Architectural Invariants (${invs.length})`);
            invs.forEach((inv) => lines.push(`- **${inv.id} [${inv.severity} · ${inv.status}]:** ${inv.rule} (Scope: \`${inv.scope || "*"}\`)${inv.note ? ` — Note: ${inv.note}` : ""}`));
          }
        }
        return lines.join("\n");
      }

      function syncPromptOutput() {
        const text = compilePrompt();
        $("prompt-output").value = text;
        $("prompt-stats").textContent = `${state.selected.size ? state.selected.size + " queued" : "Full atlas"} · ${text.length.toLocaleString()} chars`;
      }

      function renderSelectionUI() {
        const ids = Array.from(state.selected);
        $("studio-count").textContent = ids.length ? `${ids.length} queued` : "0";
        $("selection-bar").classList.toggle("visible", ids.length > 0 && !state.studioOpen);
        $("sel-summary").textContent = `${ids.length} queued`;
        $("sel-chips").innerHTML = ids.length
          ? ids.map((id) => `<span class="q-chip">${esc(id)} <button type="button" data-unqueue="${esc(id)}">×</button></span>`).join("")
          : `<span style="font-size:12px;color:var(--faint);">All ADRs &amp; components included by default, or check specific ones.</span>`;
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
          { label: "Action: Run Drift Audit", kind: "action", act: "drift-audit" },
          { label: "Action: Draft New ADR", kind: "action", act: "draft-adr" },
          { label: "Action: Refresh Atlas", kind: "action", act: "refresh-atlas" },
          { label: "Action: Paste AI Reply (ChatGPT / Claude)", kind: "action", act: "paste" },
          { label: "Action: Copy Remix / Edit Prompt (customize HTML)", kind: "action", act: "remix" },
          { label: "Action: Save adr-atlas.js", kind: "action", act: "save" },
          { label: "Action: Toggle Theme", kind: "action", act: "theme" },
          { label: "Action: Start Help Tour (?)", kind: "action", act: "tour" }
        ];
        (d.adrs || []).forEach((a) => entries.push({ label: `${a.id} — ${a.title}`, kind: "adr", id: a.id }));
        (d.components || []).forEach((c) => entries.push({ label: `${c.name} [${c.layer}] — ${c.path}`, kind: "component", id: c.id }));
        (d.invariants || []).forEach((inv) => entries.push({ label: `${inv.id} [${inv.status}] — ${inv.rule}`, kind: "invariant", id: inv.id }));
        (d.glossary || []).forEach((g) => entries.push({ label: `${g.term} — ${g.livesIn}`, kind: "glossary", id: g.term }));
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
        const nav = e.target.closest(".nav-btn[data-tab]");
        if (nav) { setTab(nav.dataset.tab); return; }

        if (e.target.matches(".queue-chk")) {
          e.stopPropagation();
          const id = e.target.dataset.id;
          if (e.target.checked) state.selected.add(id); else state.selected.delete(id);
          renderSelectionUI();
          renderAdrInspector();
          return;
        }

        const focusRow = e.target.closest("[data-focus-adr]");
        if (focusRow && !e.target.closest("input, button")) {
          state.focusedAdrId = focusRow.getAttribute("data-focus-adr");
          syncUrlHash();
          document.querySelectorAll(".adr-row").forEach((r) => r.classList.toggle("focused", r === focusRow));
          renderAdrInspector();
          return;
        }

        const jumpAdr = e.target.closest("[data-jump-adr]");
        if (jumpAdr) { jumpToAdr(jumpAdr.getAttribute("data-jump-adr")); return; }

        const jumpLayer = e.target.closest("[data-jump-layer]");
        if (jumpLayer) { state.layerFilter = jumpLayer.getAttribute("data-jump-layer"); setTab("map"); return; }

        const selCmp = e.target.closest("[data-select-cmp]");
        if (selCmp) {
          state.selectedComponentId = selCmp.getAttribute("data-select-cmp");
          syncUrlHash();
          renderArchCanvas();
          renderComponentDetail();
          return;
        }

        const tq = e.target.closest("[data-toggle-queue]");
        if (tq) {
          const id = tq.getAttribute("data-toggle-queue");
          if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
          renderSelectionUI();
          renderAdrRowsOnly();
          renderAdrInspector();
          renderArchCanvas();
          renderComponentDetail();
          return;
        }

        const unq = e.target.closest("[data-unqueue]");
        if (unq) {
          state.selected.delete(unq.getAttribute("data-unqueue"));
          renderSelectionUI();
          renderAdrRowsOnly();
          renderAdrInspector();
          renderArchCanvas();
          renderComponentDetail();
          return;
        }

        const cmd = e.target.closest(".cmd-item");
        if (cmd) {
          $("cmd-modal").classList.remove("open");
          const kind = cmd.dataset.cmdKind;
          if (kind === "action") {
            const act = cmd.dataset.cmdAct;
            if (act === "drift-audit" || act === "draft-adr" || act === "refresh-atlas") { state.promptMode = act; openStudio(true); }
            else if (act === "paste") openPasteModal();
            else if (act === "remix") copyText(buildRemixPrompt(), "Remix / Direct-Edit prompt copied");
            else if (act === "save") saveSlateJs();
            else if (act === "theme") $("btn-theme").click();
            else if (act === "tour") startTour();
          } else if (kind === "adr") {
            jumpToAdr(cmd.dataset.cmdId);
          } else if (kind === "component") {
            state.selectedComponentId = cmd.dataset.cmdId;
            state.layerFilter = "all";
            setTab("map");
          } else if (kind === "invariant") {
            setTab("glossary");
          } else if (kind === "glossary") {
            state.glossarySearch = cmd.dataset.cmdId;
            setTab("glossary");
          }
        }
      });

      document.addEventListener("change", (e) => {
        if (e.target.matches("[data-inv-status]")) {
          const inv = (state.data.invariants || []).find((x) => x.id === e.target.getAttribute("data-inv-status"));
          if (inv) { inv.status = e.target.value; markDirty(true); renderCounts(); renderMain(); syncPromptOutput(); }
        }
      });

      document.addEventListener("input", (e) => {
        if (e.target.matches("[data-inv-note]")) {
          const inv = (state.data.invariants || []).find((x) => x.id === e.target.getAttribute("data-inv-note"));
          if (inv) { inv.note = e.target.value; markDirty(true); syncPromptOutput(); }
        }
      });

      $("btn-theme").onclick = () => { const dark = document.documentElement.classList.toggle("dark"); try { localStorage.setItem(`agent-slate-theme:${SLATE_ID}`, dark ? "dark" : "light"); } catch {} applyBranding(dark ? "dark" : "light"); if (state.tab === "map") renderArchCanvas(); };
      $("btn-reload").onclick = () => { const s = document.createElement("script"); s.src = `./adr-atlas.js?t=${Date.now()}`; s.onload = () => { loadInitialData(); renderAll(); toast("Reloaded"); }; s.onerror = () => toast("No ./adr-atlas.js found (Demo)"); document.body.appendChild(s); };
      $("btn-save-js").onclick = saveSlateJs;
      $("btn-open-file").onclick = openSlateFile;
      $("btn-reset-draft").onclick = () => { clearBrowserDraft(); loadInitialData(); renderAll(); toast("Draft cleared"); };
      $("btn-copy-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      if ($("btn-mark-diff-seen")) $("btn-mark-diff-seen").onclick = markAllChangesSeen;
      $("btn-export").onclick = () => { const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "adr-atlas.json"; a.click(); URL.revokeObjectURL(a.href); };
      $("file-import").onchange = (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => loadFileText(r.result, f.name, null); r.readAsText(f); e.target.value = ""; };

      $("btn-drift-audit").onclick = () => { state.promptMode = "drift-audit"; openStudio(true); };
      $("btn-toggle-studio").onclick = () => openStudio(!state.studioOpen);
      $("btn-open-studio-bar").onclick = () => openStudio(true);
      $("btn-close-studio").onclick = () => openStudio(false);
      $("studio-backdrop").onclick = (e) => { if (e.target === $("studio-backdrop")) openStudio(false); };
      $("btn-clear-sel").onclick = $("btn-drawer-clear").onclick = () => { state.selected.clear(); renderSelectionUI(); renderAdrRowsOnly(); renderAdrInspector(); renderArchCanvas(); renderComponentDetail(); };
      $("prompt-modes").onclick = (e) => { const b = e.target.closest("[data-mode]"); if (!b) return; state.promptMode = b.dataset.mode; $("prompt-modes").querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("active", x === b)); syncPromptOutput(); };
      $("chk-include-invariants").onchange = (e) => { state.includeInvariants = e.target.checked; syncPromptOutput(); };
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
      $("btn-apply-paste").onclick = () => { if (!state.parsedPaste) return; state.data = state.parsedPaste.nextData; markDirty(true); $("paste-modal").classList.remove("open"); refreshSessionDiff(); renderAll(); toast(`Applied (${state.parsedPaste.summary})`); };

      $("btn-open-cmd").onclick = openCmd;
      $("cmd-modal").onclick = (e) => { if (e.target === $("cmd-modal")) $("cmd-modal").classList.remove("open"); };
      $("cmd-input").oninput = (e) => renderCmdResults(e.target.value);

      const TOUR_STEPS = [
        {
          title: "Welcome to ADR Atlas",
          body: "Your living architecture ledger: track ADRs, supersede chains, component boundaries, invariants, and codebase glossary offline.",
          tip: "Works with coding agents and standalone ChatGPT / Claude Desktop (? replays tour).",
          target: null,
          studio: false
        },
        {
          title: "Architecture Health Overview",
          body: "Monitor accepted ADRs, proposed or due-review decisions, mapped components, and enforced vs drifting invariants at a glance.",
          tip: "Click any alert card or layer pill to jump straight to the relevant view.",
          tab: "overview",
          target: ".metric-strip",
          studio: false
        },
        {
          title: "Inspect ADRs & Supersede Chains",
          body: "Filter ADRs by status, queue items for agent review, edit status or human notes inline, and follow clickable supersedes/supersededBy links.",
          tip: "Inline edits auto-save as browser drafts until you save adr-atlas.js.",
          tab: "adrs",
          target: "#adr-inspector-host",
          studio: false
        },
        {
          title: "D3.js Force-Directed Architecture Graph",
          body: "Powered by D3.js: click ⚡ D3 Auto-Layout or enable 🧲 Live Springs so neighbors flex smoothly as you drag nodes, scroll or pan via d3.zoom, inspect 1-hop/2-hop blast radius, and spot crimson drift rings.",
          tip: "Node coordinates auto-save to your browser draft until you save adr-atlas.js.",
          tab: "map",
          target: "#arch-canvas",
          studio: false
        },
        {
          title: "Run Drift Audit & Compile Prompts",
          body: "Click Run Drift Audit to open Prompt Studio with queued ADRs, component boundaries, and invariants compiled for your coding agent or Chat App.",
          tip: "Use Paste AI Reply to merge fenced JSON updates back into the atlas.",
          target: "#btn-drift-audit",
          studio: false
        },
        {
          title: "Customize Theme & Invariants",
          body: "Switch presets, accent colors, sidebar theme, and density in Schema & Theme, then save directly to adr-atlas.js.",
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
      applyUrlHash();
      initTourBadge();
      renderAll();
    })();
