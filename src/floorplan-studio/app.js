    (function () {
      const MANIFEST = JSON.parse(document.getElementById("agent-slate-manifest").textContent);
      const SLATE_ID = MANIFEST.id;
      const DRAFT_KEY = `agent-slate-draft:${SLATE_ID}`;
      const TOUR_KEY = `agent-slate-tour-seen:${SLATE_ID}`;
      const VALID_TABS = ["board", "items"];

      const FURNITURE_CATALOG = [
        { kind: "sofa", label: "+ Sofa", name: "3-Seat Sofa", w: 7.0, h: 3.0, color: "#2563eb", isFloor: false },
        { kind: "desk", label: "+ Desk", name: "Work Desk", w: 5.0, h: 2.5, color: "#b45309", isFloor: false },
        { kind: "dining", label: "+ Dining Table", name: "Dining Table", w: 6.0, h: 3.5, color: "#92400e", isFloor: false },
        { kind: "bed", label: "+ Bed", name: "Queen Bed", w: 5.0, h: 6.5, color: "#4f46e5", isFloor: false },
        { kind: "armchair", label: "+ Armchair", name: "Lounge Chair", w: 3.0, h: 3.0, color: "#0f766e", isFloor: false },
        { kind: "bookshelf", label: "+ Bookshelf", name: "Bookshelf", w: 4.5, h: 1.5, color: "#78350f", isFloor: false },
        { kind: "table", label: "+ Coffee Table", name: "Coffee Table", w: 4.0, h: 1.8, color: "#b45309", isFloor: false },
        { kind: "rug", label: "+ Rug", name: "Area Rug", w: 8.0, h: 5.5, color: "#64748b", isFloor: true },
        { kind: "plant", label: "+ Plant", name: "Potted Plant", w: 1.8, h: 1.8, color: "#15803d", isFloor: false }
      ];

      const DEMO_DATA = {
        schemaVersion: "1.0",
        project: {
          name: "Sunlit Living & Studio",
          subtitle: "18' × 14' Open Living Room · WFH & Guest Layouts",
          roomWidth: 18,
          roomDepth: 14,
          unit: "ft",
          activeLayoutId: "LAY-A",
          updatedAt: "2026-12-01T10:30:00Z",
          updatedBy: "demo",
          ui: {
            title: "Floorplan Sketchpad",
            badgeText: "FP",
            browserTabTitle: "Floorplan Sketchpad · Room & Furniture Studio",
            accentColor: "#2563eb",
            surfaceTint: "warm",
            defaultMode: "light",
            density: "comfortable",
            faviconColor: "#2563eb"
          }
        },
        openings: [
          { id: "OP-DOOR-ENTRY", kind: "door", wall: "west", offset: 1.5, width: 3.0, swing: "in-right", label: "Entry Door" },
          { id: "OP-DOOR-BALCONY", kind: "door", wall: "south", offset: 12.5, width: 3.0, swing: "out-left", label: "Patio Door" },
          { id: "OP-WIN-1", kind: "window", wall: "south", offset: 3.0, width: 5.5, label: "South Picture Window" },
          { id: "OP-WIN-2", kind: "window", wall: "east", offset: 4.5, width: 4.5, label: "East Morning Window" }
        ],
        layouts: [
          {
            id: "LAY-A",
            name: "Layout A: WFH & Relax",
            description: "Quiet north-wall desk with side daylight and open south-window lounge.",
            items: [
              { id: "FURN-01", name: "Woven Area Rug", kind: "rug", x: 3.5, y: 6.5, w: 9.0, h: 6.5, rot: 0, color: "#64748b", locked: false, isFloor: true, note: "Anchors sofa front legs & lounge chair." },
              { id: "FURN-02", name: "3-Seat Linen Sofa", kind: "sofa", x: 4.5, y: 10.2, w: 7.0, h: 3.0, rot: 180, color: "#2563eb", locked: false, isFloor: false, note: "Leaves 10 in curtain clearance at south window." },
              { id: "FURN-03", name: "Oak Coffee Table", kind: "table", x: 6.0, y: 7.0, w: 4.0, h: 1.8, rot: 0, color: "#b45309", locked: false, isFloor: false, note: "17 in comfortable reach from sofa." },
              { id: "FURN-04", name: "Lounge Armchair", kind: "armchair", x: 12.5, y: 7.5, w: 3.0, h: 3.0, rot: 270, color: "#0f766e", locked: false, isFloor: false, note: "Angled toward conversation circle & patio." },
              { id: "FURN-05", name: "Standing WFH Desk", kind: "desk", x: 6.0, y: 0.5, w: 5.5, h: 2.5, rot: 0, color: "#b45309", locked: true, isFloor: false, note: "Locked near north wall outlet; zero glare." },
              { id: "FURN-06", name: "Walnut Bookshelf", kind: "bookshelf", x: 12.5, y: 0.5, w: 4.5, h: 1.5, rot: 0, color: "#78350f", locked: false, isFloor: false, note: "Video-call backdrop & printer storage." },
              { id: "FURN-07", name: "Media Credenza", kind: "bookshelf", x: 0.5, y: 6.5, w: 4.0, h: 1.5, rot: 90, color: "#78350f", locked: false, isFloor: false, note: "Clear of entry door swing arc." },
              { id: "FURN-08", name: "Fiddle-Leaf Fig", kind: "plant", x: 1.0, y: 11.5, w: 1.8, h: 1.8, rot: 0, color: "#15803d", locked: false, isFloor: false, note: "Bright indirect south-west corner." }
            ]
          },
          {
            id: "LAY-B",
            name: "Layout B: Hosting Guests",
            description: "Adds a 6-seat dining zone by the east window while keeping patio walkway open.",
            items: [
              { id: "FURN-101", name: "Woven Area Rug", kind: "rug", x: 1.5, y: 6.5, w: 8.5, h: 6.5, rot: 0, color: "#64748b", locked: false, isFloor: true, note: "Defines living lounge zone." },
              { id: "FURN-102", name: "3-Seat Linen Sofa", kind: "sofa", x: 2.0, y: 10.2, w: 7.0, h: 3.0, rot: 180, color: "#2563eb", locked: false, isFloor: false, note: "Shifted west to open patio aisle." },
              { id: "FURN-103", name: "Oak Coffee Table", kind: "table", x: 3.5, y: 7.2, w: 4.0, h: 1.8, rot: 0, color: "#b45309", locked: false, isFloor: false, note: "Centered in front of sofa." },
              { id: "FURN-104", name: "Lounge Armchair", kind: "armchair", x: 8.8, y: 7.2, w: 3.0, h: 3.0, rot: 270, color: "#0f766e", locked: false, isFloor: false, note: "Pivot seat between dining & lounge." },
              { id: "FURN-105", name: "6-Seat Dining Table", kind: "dining", x: 10.5, y: 1.5, w: 6.0, h: 3.5, rot: 0, color: "#92400e", locked: false, isFloor: false, note: "East morning sun & 3 ft chair pull-out." },
              { id: "FURN-106", name: "Compact WFH Desk", kind: "desk", x: 4.5, y: 0.5, w: 4.5, h: 2.2, rot: 0, color: "#b45309", locked: true, isFloor: false, note: "Tucked north wall alcove." },
              { id: "FURN-107", name: "Fiddle-Leaf Fig", kind: "plant", x: 15.5, y: 11.0, w: 1.8, h: 1.8, rot: 0, color: "#15803d", locked: false, isFloor: false, note: "Frames patio doorway." }
            ]
          }
        ],
        guardrails: [
          "Keep at least 30 in (2.5 ft) of clear walkway between major seating, walls, and doors.",
          "Never place solid furniture inside inward door swing arcs.",
          "Position desk monitors perpendicular to windows to avoid afternoon screen glare.",
          "Leave 16–18 in reach between sofa front and coffee table."
        ]
      };

      const UI_PRESETS = [
        { name: "Drafting Vellum", accentColor: "#2563eb", surfaceTint: "warm", defaultMode: "light" },
        { name: "Warm Oak Studio", accentColor: "#b45309", surfaceTint: "warm", defaultMode: "light" },
        { name: "Blueprint Cobalt", accentColor: "#1d4ed8", surfaceTint: "cool", defaultMode: "light" },
        { name: "Sage Conservatory", accentColor: "#15803d", surfaceTint: "neutral", defaultMode: "light" },
        { name: "Dark Blueprint", accentColor: "#60a5fa", surfaceTint: "obsidian", defaultMode: "dark" }
      ];

      const state = {
        data: null,
        isDemo: false,
        hasDraft: false,
        fileHandle: null,
        dirty: false,
        tab: "board",
        density: "comfortable",
        selectedItemId: null,
        snapGrid: true,
        showHalos: false,
        showSunbeams: true,
        renderStyle: "sketch",
        aiOpen: false,
        settingsOpen: false,
        promptMode: "optimize-flow",
        includeRules: true,
        extraNote: "",
        parsedPaste: null,
        tourOpen: false,
        tourIdx: 0,
        drag: null,
        canvasGeom: null
      };

      const $ = (id) => document.getElementById(id);
      function esc(v) {
        return String(v ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }
      function toast(msg) {
        const el = $("toast");
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(toast._t);
        toast._t = setTimeout(() => el.classList.remove("show"), 2400);
      }
      async function copyText(text, okMsg) {
        try {
          await navigator.clipboard.writeText(text);
          toast(okMsg || "Copied");
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          toast(okMsg || "Copied");
        }
      }

      function stripEnvelope(raw) {
        return String(raw || "").trim()
          .replace(/^\s*\(window\.__AGENT_SLATES__\s*\|\|=\s*\{\}\)\[[^\]]+\]\s*=\s*/, "")
          .replace(/^\s*window\.STATUS_TRACKER_DATA\s*=\s*/, "")
          .replace(/;\s*$/, "");
      }

      function extractJsonFromReply(rawText) {
        const src = String(rawText || "").trim();
        if (!src) return null;
        const blocks = [...src.matchAll(/```(?:json|js|javascript)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
        for (const c of blocks.concat([src])) {
          try {
            const p = JSON.parse(stripEnvelope(c));
            if (p && typeof p === "object" && !Array.isArray(p)) return p;
          } catch {}
        }
        const f = src.indexOf("{"), l = src.lastIndexOf("}");
        if (f >= 0 && l > f) {
          try {
            const p = JSON.parse(src.slice(f, l + 1));
            if (p && typeof p === "object" && !Array.isArray(p)) return p;
          } catch {}
        }
        return null;
      }

      function mergeById(existingArr, patchArr) {
        const list = (existingArr || []).map((x) => Object.assign({}, x));
        const idxById = new Map(list.map((x, i) => [x.id, i]));
        let added = 0, updated = 0;
        for (const inc of patchArr || []) {
          if (!inc || typeof inc !== "object") continue;
          if (inc.id && idxById.has(inc.id)) {
            const idx = idxById.get(inc.id);
            const prev = list[idx];
            if (Array.isArray(prev.items) && Array.isArray(inc.items)) {
              const nested = mergeById(prev.items, inc.items);
              list[idx] = Object.assign({}, prev, inc, { items: nested.list });
            } else {
              list[idx] = Object.assign({}, prev, inc);
            }
            updated++;
          } else {
            list.push(inc);
            if (inc.id) idxById.set(inc.id, list.length - 1);
            added++;
          }
        }
        return { list, added, updated };
      }

      function mergeIncomingPatch(currentData, incoming) {
        const cur = JSON.parse(JSON.stringify(currentData || {}));
        const isFull = Boolean(incoming.schemaVersion || (incoming.project && Array.isArray(incoming.layouts)));
        let added = 0, updated = 0;
        if (isFull) {
          const prevUi = (cur.project && cur.project.ui) || {};
          const next = JSON.parse(JSON.stringify(incoming));
          next.project = next.project || {};
          if (!next.project.ui && Object.keys(prevUi).length) next.project.ui = prevUi;
          next.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
          return { nextData: next, summary: `Full update (${(next.layouts || []).length} layouts)` };
        }
        if (incoming.project) {
          const prevUi = (cur.project && cur.project.ui) || {};
          cur.project = Object.assign({}, cur.project || {}, incoming.project);
          if (!incoming.project.ui && Object.keys(prevUi).length) cur.project.ui = prevUi;
        }
        for (const key of ["layouts", "openings"]) {
          if (Array.isArray(incoming[key])) {
            const res = mergeById(cur[key], incoming[key]);
            cur[key] = res.list;
            added += res.added;
            updated += res.updated;
          }
        }
        if (Array.isArray(incoming.items) && Array.isArray(cur.layouts) && cur.layouts.length) {
          const activeId = (cur.project && cur.project.activeLayoutId) || cur.layouts[0].id;
          const lay = cur.layouts.find((l) => l.id === activeId) || cur.layouts[0];
          const res = mergeById(lay.items, incoming.items);
          lay.items = res.list;
          added += res.added;
          updated += res.updated;
        }
        if (Array.isArray(incoming.guardrails)) {
          cur.guardrails = incoming.guardrails;
          updated++;
        }
        cur.project = cur.project || {};
        cur.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
        return { nextData: cur, summary: `+${added} added, ${updated} updated` };
      }

      function saveBrowserDraft() {
        try {
          localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: Date.now(), data: state.data }));
          state.hasDraft = true;
          $("draft-pill").style.display = "inline-flex";
        } catch {}
      }
      function clearBrowserDraft() {
        try { localStorage.removeItem(DRAFT_KEY); } catch {}
        state.hasDraft = false;
        $("draft-pill").style.display = "none";
      }
      function serializeSlateJs(data) {
        return `(window.__AGENT_SLATES__ ||= {})[${JSON.stringify(SLATE_ID)}] = ${JSON.stringify(data, null, 2)};\n`;
      }
      function markDirty(on = true) {
        state.dirty = !!on;
        if (on) saveBrowserDraft();
      }

      async function saveSlateJs() {
        state.data.project = state.data.project || {};
        state.data.project.updatedAt = new Date().toISOString().slice(0, 19) + "Z";
        const content = serializeSlateJs(state.data);
        const fileName = `${SLATE_ID}.js`;
        if (state.fileHandle && state.fileHandle.createWritable) {
          try {
            const w = await state.fileHandle.createWritable();
            await w.write(content);
            await w.close();
            markDirty(false);
            clearBrowserDraft();
            toast(`Saved directly to ${state.fileHandle.name || fileName}`);
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        if (typeof window.showSaveFilePicker === "function") {
          try {
            const h = await window.showSaveFilePicker({
              suggestedName: fileName,
              types: [{ description: "Agent Slate Data (.js)", accept: { "application/javascript": [".js"] } }]
            });
            const w = await h.createWritable();
            await w.write(content);
            await w.close();
            state.fileHandle = h;
            markDirty(false);
            clearBrowserDraft();
            toast(`Saved directly to ${h.name || fileName}`);
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        const blob = new Blob([content], { type: "application/javascript" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        markDirty(false);
        toast(`Downloaded ${fileName}`);
      }

      async function openSlateFile() {
        if (typeof window.showOpenFilePicker === "function") {
          try {
            const [h] = await window.showOpenFilePicker({
              types: [{ description: "Slate Data (.js / .json)", accept: { "application/javascript": [".js"], "application/json": [".json"] } }],
              multiple: false
            });
            const f = await h.getFile();
            loadFileText(await f.text(), f.name, /\.js$/i.test(f.name) ? h : null);
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        $("file-import").click();
      }

      function loadFileText(text, fileName, handle) {
        try {
          state.data = JSON.parse(stripEnvelope(text));
          state.isDemo = false;
          state.fileHandle = handle || null;
          state.selectedItemId = null;
          markDirty(false);
          clearBrowserDraft();
          renderAll();
          toast(handle ? `Connected ${fileName}` : `Loaded ${fileName}`);
        } catch (err) {
          toast("Invalid file: " + err.message);
        }
      }

      function loadInitialData() {
        const live = (window.__AGENT_SLATES__ || {})[SLATE_ID];
        let draft = null;
        try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch {}
        if (live && typeof live === "object") {
          const diskTime = Date.parse((live.project && live.project.updatedAt) || 0) || 0;
          if (draft && draft.data && draft.savedAt > diskTime) {
            state.data = draft.data;
            state.isDemo = false;
            state.hasDraft = true;
          } else {
            state.data = live;
            state.isDemo = false;
            if (draft) clearBrowserDraft();
          }
        } else if (draft && draft.data) {
          state.data = draft.data;
          state.isDemo = true;
          state.hasDraft = true;
        } else {
          state.data = JSON.parse(JSON.stringify(DEMO_DATA));
          state.isDemo = true;
          state.hasDraft = false;
        }
        $("draft-pill").style.display = state.hasDraft ? "inline-flex" : "none";
      }

      function hexToRgb(hex) {
        const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || "").trim());
        return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
      }
      function hexLuminance(hex) {
        const rgb = hexToRgb(hex);
        if (!rgb) return null;
        const [r, g, b] = rgb.map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      function updateFavicon(text, bg) {
        const label = (text || "FP").slice(0, 3).toUpperCase();
        const fs = label.length === 1 ? 34 : label.length === 2 ? 26 : 20;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${bg || "#2563eb"}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="${fs}">${esc(label)}</text></svg>`;
        let link = document.querySelector("link[rel='icon']");
        if (!link) {
          link = document.createElement("link");
          link.rel = "icon";
          document.head.appendChild(link);
        }
        link.href = "data:image/svg+xml," + encodeURIComponent(svg);
      }

      function mergedUi() {
        const wsUi = (window.__AGENT_SLATES__ && window.__AGENT_SLATES__.workspace && window.__AGENT_SLATES__.workspace.ui) || {};
        const proj = (state.data && state.data.project) || {};
        return Object.assign({}, wsUi, proj.ui || {});
      }

      function applyBranding(overrideMode) {
        const ui = mergedUi();
        const root = document.documentElement;
        let savedMode = null;
        try { savedMode = localStorage.getItem(`agent-slate-theme:${SLATE_ID}`); } catch {}
        const mode = overrideMode || savedMode || ui.defaultMode || "light";
        const isDark = mode === "dark" || (mode === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
        root.classList.toggle("dark", isDark);
        root.setAttribute("data-tint", ["neutral", "warm", "cool", "obsidian"].includes(ui.surfaceTint) ? ui.surfaceTint : "warm");
        if (!state._densityTouched && (ui.density === "compact" || ui.density === "comfortable")) state.density = ui.density;
        root.classList.toggle("density-compact", state.density === "compact");

        let accent = ui.accentColor || "#2563eb";
        if (isDark && accent.toLowerCase() === "#2563eb") accent = "#60a5fa";
        const rgb = hexToRgb(accent);
        if (rgb) {
          const lum = hexLuminance(accent);
          root.style.setProperty("--accent", accent);
          root.style.setProperty("--accent-ink", lum !== null && lum > 0.48 ? "#0f172a" : "#ffffff");
          root.style.setProperty("--accent-soft", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.16 : 0.1})`);
          root.style.setProperty("--accent-border", `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.36 : 0.28})`);
        }

        const badge = (ui.badgeText || "FP").slice(0, 3).toUpperCase();
        const title = ui.title || "Floorplan Sketchpad";
        $("hdr-title").textContent = title;
        $("hdr-mode-pill").innerHTML = state.isDemo
          ? '<span class="dot dot-amber"></span> Sample Preview'
          : '<span class="dot dot-green"></span> Live';
        document.title = ui.browserTabTitle || `${title} · Room & Furniture Studio`;
        updateFavicon(badge, ui.faviconColor || ui.accentColor || "#2563eb");
      }

      // Spatial Geometry & Collision Helpers
      function getRoomDims() {
        const p = (state.data && state.data.project) || {};
        return {
          w: Math.max(6, Number(p.roomWidth) || 18),
          d: Math.max(6, Number(p.roomDepth) || 14)
        };
      }
      function getActiveLayout() {
        const layouts = (state.data && state.data.layouts) || [];
        if (!layouts.length) return null;
        const activeId = state.data.project && state.data.project.activeLayoutId;
        return layouts.find((l) => l.id === activeId) || layouts[0];
      }
      function getItemFootprint(it) {
        const rot = ((Number(it.rot) || 0) % 360 + 360) % 360;
        const w = Math.max(0.5, Number(it.w) || 2);
        const h = Math.max(0.5, Number(it.h) || 2);
        const effW = (rot === 90 || rot === 270) ? h : w;
        const effH = (rot === 90 || rot === 270) ? w : h;
        return { x: Number(it.x) || 0, y: Number(it.y) || 0, effW, effH, w, h, rot };
      }
      function snapVal(val) {
        return state.snapGrid ? Math.round(val * 2) / 2 : Math.round(val * 10) / 10;
      }
      function clampItemToRoom(it) {
        const room = getRoomDims();
        const fp = getItemFootprint(it);
        it.x = Math.max(0, Math.min(Math.max(0, room.w - fp.effW), Number(it.x) || 0));
        it.y = Math.max(0, Math.min(Math.max(0, room.d - fp.effH), Number(it.y) || 0));
      }
      function rectsOverlap(a, b, tol = 0.05) {
        return a.x < b.x + b.effW - tol && a.x + a.effW > b.x + tol &&
               a.y < b.y + b.effH - tol && a.y + a.effH > b.y + tol;
      }
      function getDoorSwingBox(op, room) {
        if (!op || op.kind !== "door") return null;
        const swing = op.swing || "in-right";
        if (!swing.startsWith("in")) return null;
        const w = Math.max(1.5, Number(op.width) || 3);
        const off = Math.max(0, Number(op.offset) || 0);
        if (op.wall === "north") return { x: off, y: 0, effW: w, effH: w, label: op.label || "Door Swing" };
        if (op.wall === "south") return { x: off, y: room.d - w, effW: w, effH: w, label: op.label || "Door Swing" };
        if (op.wall === "west") return { x: 0, y: off, effW: w, effH: w, label: op.label || "Door Swing" };
        if (op.wall === "east") return { x: room.w - w, y: off, effW: w, effH: w, label: op.label || "Door Swing" };
        return null;
      }
      function analyzeLayout(layout) {
        const room = getRoomDims();
        const items = (layout && layout.items) || [];
        const solids = items.filter((it) => !it.isFloor && it.kind !== "rug");
        const overlapPairs = [];
        const collidingIds = new Set();
        const itemWarnings = new Map();

        const addWarn = (id, msg) => {
          if (!itemWarnings.has(id)) itemWarnings.set(id, []);
          itemWarnings.get(id).push(msg);
        };

        for (let i = 0; i < solids.length; i++) {
          const a = solids[i];
          const fa = getItemFootprint(a);
          if (fa.x < -0.02 || fa.y < -0.02 || fa.x + fa.effW > room.w + 0.02 || fa.y + fa.effH > room.d + 0.02) {
            collidingIds.add(a.id);
            addWarn(a.id, "Exceeds room walls");
          }
          for (let j = i + 1; j < solids.length; j++) {
            const b = solids[j];
            const fb = getItemFootprint(b);
            if (rectsOverlap(fa, fb)) {
              overlapPairs.push([a.id, b.id]);
              collidingIds.add(a.id);
              collidingIds.add(b.id);
              addWarn(a.id, `Overlaps ${b.name}`);
              addWarn(b.id, `Overlaps ${a.name}`);
            }
          }
        }

        const doorWarnings = [];
        for (const op of (state.data && state.data.openings) || []) {
          const box = getDoorSwingBox(op, room);
          if (!box) continue;
          for (const s of solids) {
            if (rectsOverlap(getItemFootprint(s), box, 0.08)) {
              collidingIds.add(s.id);
              doorWarnings.push(op.id);
              addWarn(s.id, `Blocks ${op.label || "door"} swing`);
            }
          }
        }

        const solidArea = solids.reduce((sum, it) => {
          const fp = getItemFootprint(it);
          return sum + fp.effW * fp.effH;
        }, 0);
        const roomArea = room.w * room.d;
        const utilPct = roomArea > 0 ? Math.min(100, Math.round((solidArea / roomArea) * 100)) : 0;

        return {
          overlapCount: overlapPairs.length + doorWarnings.length,
          collidingIds,
          doorWarnings: new Set(doorWarnings),
          itemWarnings,
          utilPct,
          roomArea,
          solidCount: solids.length
        };
      }

      function renderCounts() {
        const layouts = (state.data && state.data.layouts) || [];
        const active = getActiveLayout();
        const analysis = analyzeLayout(active);
        $("cnt-layouts").textContent = String(layouts.length);
        const itemsEl = $("cnt-items");
        const count = active ? (active.items || []).length : 0;
        itemsEl.textContent = analysis.overlapCount ? `${count} · ${analysis.overlapCount}⚠` : String(count);
        itemsEl.className = "tab-badge" + (analysis.overlapCount ? " alert" : "");
        document.querySelectorAll(".nav-tab[data-tab]").forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.tab === state.tab);
        });
      }

      function setTab(tab) {
        if (!VALID_TABS.includes(tab)) tab = "board";
        state.tab = tab;
        renderCounts();
        renderMain();
      }

      // HTML5 2D Canvas Architectural Renderer
      function hashSeed(str) {
        let h = 2166136261;
        const s = String(str || "seed");
        for (let i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return (h >>> 0) || 1;
      }

      function drawRoundedRect(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
      }

      function drawFurnitureVector(ctx, it, wPx, hPx, isDark, isSelected, isColliding, rc) {
        const hw = wPx / 2, hh = hPx / 2;
        const baseColor = it.color || "#2563eb";
        const rgb = hexToRgb(baseColor) || [37, 99, 235];
        const fillAlpha = it.isFloor ? (isDark ? 0.16 : 0.1) : (isDark ? 0.28 : 0.16);
        const strokeCol = isColliding
          ? (isDark ? "#fb7185" : "#dc2626")
          : (isSelected ? (isDark ? "#60a5fa" : "#2563eb") : baseColor);
        const fillCss = isColliding
          ? (isDark ? "rgba(251,113,133,0.28)" : "rgba(220,38,38,0.18)")
          : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${fillAlpha})`;

        if (rc) {
          const seed = hashSeed(it.id);
          const partFill = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.24 : 0.16})`;
          ctx.save();
          if (it.kind === "plant") {
            const rad = Math.min(hw, hh) * 0.9;
            rc.circle(0, 0, rad * 2, {
              seed,
              roughness: 1.35,
              stroke: strokeCol,
              strokeWidth: isSelected ? 2.1 : 1.4,
              fill: fillCss,
              fillStyle: "hachure",
              hachureGap: 6
            });
            for (let a = 0; a < 6; a++) {
              ctx.save();
              ctx.rotate((a * Math.PI) / 3);
              rc.ellipse(rad * 0.42, 0, rad * 0.86, rad * 0.4, {
                seed: seed + a + 11,
                roughness: 1.0,
                stroke: strokeCol,
                strokeWidth: 1.1,
                fill: partFill,
                fillStyle: "solid"
              });
              ctx.restore();
            }
            rc.circle(0, 0, rad * 0.56, {
              seed: seed + 99,
              roughness: 0.9,
              stroke: strokeCol,
              strokeWidth: 1.2,
              fill: partFill,
              fillStyle: "solid"
            });
            ctx.restore();
            return;
          }

          rc.rectangle(-hw, -hh, wPx, hPx, {
            seed,
            roughness: it.isFloor ? 1.55 : 1.15,
            bowing: 0.9,
            stroke: strokeCol,
            strokeWidth: isSelected ? 2.2 : (isColliding ? 2 : 1.45),
            fill: fillCss,
            fillStyle: it.kind === "rug" ? "cross-hatch" : "hachure",
            hachureGap: it.kind === "rug" ? 9 : 6,
            fillWeight: 0.85,
            strokeLineDash: it.kind === "rug" ? [6, 4] : undefined
          });

          const subOpts = (offsetSeed) => ({
            seed: seed + offsetSeed,
            roughness: 0.85,
            stroke: strokeCol,
            strokeWidth: 1.1,
            fill: partFill,
            fillStyle: "solid"
          });

          if (it.kind === "sofa") {
            const backH = Math.max(7, hPx * 0.24);
            const armW = Math.max(6, wPx * 0.11);
            rc.rectangle(-hw + 2, -hh + 2, wPx - 4, backH, subOpts(1));
            rc.rectangle(-hw + 2, -hh + backH, armW, hPx - backH - 3, subOpts(2));
            rc.rectangle(hw - armW - 2, -hh + backH, armW, hPx - backH - 3, subOpts(3));
            const innerW = wPx - armW * 2 - 4;
            const seats = wPx > 95 ? 3 : 2;
            for (let s = 1; s < seats; s++) {
              const sx = -hw + armW + 2 + (innerW * s) / seats;
              rc.line(sx, -hh + backH + 2, sx, hh - 3, { seed: seed + 10 + s, roughness: 0.8, stroke: strokeCol, strokeWidth: 1.0 });
            }
          } else if (it.kind === "armchair") {
            const backH = Math.max(7, hPx * 0.25);
            const armW = Math.max(6, wPx * 0.18);
            rc.rectangle(-hw + 2, -hh + 2, wPx - 4, backH, subOpts(1));
            rc.rectangle(-hw + 2, -hh + backH, armW, hPx - backH - 3, subOpts(2));
            rc.rectangle(hw - armW - 2, -hh + backH, armW, hPx - backH - 3, subOpts(3));
          } else if (it.kind === "desk") {
            const monW = Math.min(wPx * 0.44, 46);
            const monH = Math.max(4, hPx * 0.12);
            rc.rectangle(-monW / 2, -hh + 6, monW, monH, subOpts(1));
            rc.rectangle(-monW * 0.34, hh - hPx * 0.34, monW * 0.68, Math.max(5, hPx * 0.14), { seed: seed + 2, roughness: 0.8, stroke: strokeCol, strokeWidth: 1.0 });
            const cr = Math.min(wPx * 0.16, 13);
            rc.arc(0, hh + 2, cr * 2, cr * 2, 0, Math.PI, false, { seed: seed + 3, roughness: 0.9, stroke: strokeCol, strokeWidth: 1.1 });
          } else if (it.kind === "dining") {
            rc.line(-hw + 8, -hh * 0.35, hw - 8, -hh * 0.35, { seed: seed + 1, roughness: 0.7, stroke: strokeCol, strokeWidth: 0.8 });
            rc.line(-hw + 8, hh * 0.35, hw - 8, hh * 0.35, { seed: seed + 2, roughness: 0.7, stroke: strokeCol, strokeWidth: 0.8 });
            const cols = Math.max(2, Math.round(wPx / 48));
            for (let c = 0; c < cols; c++) {
              const cx = -hw + ((c + 0.5) * wPx) / cols;
              rc.rectangle(cx - 9, -hh - 6, 18, 6, subOpts(20 + c * 2));
              rc.rectangle(cx - 9, hh, 18, 6, subOpts(21 + c * 2));
            }
          } else if (it.kind === "bed") {
            const headH = Math.max(7, hPx * 0.1);
            rc.rectangle(-hw + 2, -hh + 2, wPx - 4, headH, subOpts(1));
            const pilW = (wPx - 14) / 2;
            const pilH = Math.max(10, hPx * 0.16);
            rc.rectangle(-hw + 5, -hh + headH + 4, pilW, pilH, { seed: seed + 2, roughness: 0.9, stroke: strokeCol, strokeWidth: 1.0 });
            rc.rectangle(2, -hh + headH + 4, pilW, pilH, { seed: seed + 3, roughness: 0.9, stroke: strokeCol, strokeWidth: 1.0 });
            rc.line(-hw + 3, -hh + headH + pilH + 10, hw - 3, -hh + headH + pilH + 10, { seed: seed + 4, roughness: 0.8, stroke: strokeCol, strokeWidth: 1.0 });
          } else if (it.kind === "bookshelf") {
            const ticks = Math.max(3, Math.floor(wPx / 18));
            for (let t = 1; t < ticks; t++) {
              const tx = -hw + (wPx * t) / ticks;
              rc.line(tx, -hh + 3, tx, hh - 3, { seed: seed + t, roughness: 0.8, stroke: strokeCol, strokeWidth: 1.0 });
            }
          } else if (it.kind === "table" || it.kind === "rug") {
            const pad = it.kind === "rug" ? 8 : 6;
            rc.rectangle(-hw + pad, -hh + pad, Math.max(8, wPx - pad * 2), Math.max(8, hPx - pad * 2), { seed: seed + 5, roughness: 1.0, stroke: strokeCol, strokeWidth: 0.9 });
          }
          ctx.restore();
          return;
        }

        ctx.save();
        if (!it.isFloor) {
          ctx.shadowColor = isDark ? "rgba(0,0,0,0.48)" : "rgba(16,21,31,0.14)";
          ctx.shadowBlur = isSelected ? 14 : 7;
          ctx.shadowOffsetY = isSelected ? 4 : 2;
        }

        // Base footprint shape
        drawRoundedRect(ctx, -hw, -hh, wPx, hPx, it.kind === "plant" ? Math.min(hw, hh) : 7);
        ctx.fillStyle = isColliding
          ? (isDark ? "rgba(251,113,133,0.24)" : "rgba(220,38,38,0.14)")
          : `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${fillAlpha})`;
        ctx.fill();

        ctx.shadowColor = "transparent";
        ctx.lineWidth = isSelected ? 2.4 : (isColliding ? 2 : 1.5);
        if (it.kind === "rug") ctx.setLineDash([6, 4]);
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
        ctx.setLineDash([]);

        // Stylized architectural details per furniture kind
        ctx.strokeStyle = strokeCol;
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${isDark ? 0.24 : 0.16})`;
        ctx.lineWidth = 1.2;

        if (it.kind === "sofa") {
          const backH = Math.max(7, hPx * 0.24);
          const armW = Math.max(6, wPx * 0.11);
          drawRoundedRect(ctx, -hw + 2, -hh + 2, wPx - 4, backH, 4);
          ctx.fill(); ctx.stroke();
          drawRoundedRect(ctx, -hw + 2, -hh + backH, armW, hPx - backH - 3, 4);
          ctx.fill(); ctx.stroke();
          drawRoundedRect(ctx, hw - armW - 2, -hh + backH, armW, hPx - backH - 3, 4);
          ctx.fill(); ctx.stroke();
          // Cushion dividers
          const innerW = wPx - armW * 2 - 4;
          const seats = wPx > 95 ? 3 : 2;
          for (let s = 1; s < seats; s++) {
            const sx = -hw + armW + 2 + (innerW * s) / seats;
            ctx.beginPath();
            ctx.moveTo(sx, -hh + backH + 2);
            ctx.lineTo(sx, hh - 3);
            ctx.stroke();
          }
        } else if (it.kind === "armchair") {
          const backH = Math.max(7, hPx * 0.25);
          const armW = Math.max(6, wPx * 0.18);
          drawRoundedRect(ctx, -hw + 2, -hh + 2, wPx - 4, backH, 4);
          ctx.fill(); ctx.stroke();
          drawRoundedRect(ctx, -hw + 2, -hh + backH, armW, hPx - backH - 3, 4);
          ctx.fill(); ctx.stroke();
          drawRoundedRect(ctx, hw - armW - 2, -hh + backH, armW, hPx - backH - 3, 4);
          ctx.fill(); ctx.stroke();
        } else if (it.kind === "desk") {
          // Monitor bar near back edge + keyboard mat + chair arc
          const monW = Math.min(wPx * 0.44, 46);
          const monH = Math.max(4, hPx * 0.12);
          drawRoundedRect(ctx, -monW / 2, -hh + 6, monW, monH, 2);
          ctx.fill(); ctx.stroke();
          drawRoundedRect(ctx, -monW * 0.34, hh - hPx * 0.34, monW * 0.68, Math.max(5, hPx * 0.14), 2);
          ctx.stroke();
          // Tucked chair half-circle
          ctx.beginPath();
          ctx.arc(0, hh + 2, Math.min(wPx * 0.16, 13), Math.PI, 0, true);
          ctx.stroke();
        } else if (it.kind === "dining") {
          // Wood grain lines + tucked chairs
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.moveTo(-hw + 8, -hh * 0.35); ctx.lineTo(hw - 8, -hh * 0.35);
          ctx.moveTo(-hw + 8, hh * 0.35); ctx.lineTo(hw - 8, hh * 0.35);
          ctx.stroke();
          ctx.globalAlpha = 1;
          const cols = Math.max(2, Math.round(wPx / 48));
          for (let c = 0; c < cols; c++) {
            const cx = -hw + ((c + 0.5) * wPx) / cols;
            drawRoundedRect(ctx, cx - 9, -hh - 6, 18, 6, 2);
            ctx.fill(); ctx.stroke();
            drawRoundedRect(ctx, cx - 9, hh, 18, 6, 2);
            ctx.fill(); ctx.stroke();
          }
        } else if (it.kind === "bed") {
          const headH = Math.max(7, hPx * 0.1);
          drawRoundedRect(ctx, -hw + 2, -hh + 2, wPx - 4, headH, 3);
          ctx.fill(); ctx.stroke();
          const pilW = (wPx - 14) / 2;
          const pilH = Math.max(10, hPx * 0.16);
          drawRoundedRect(ctx, -hw + 5, -hh + headH + 4, pilW, pilH, 4);
          ctx.stroke();
          drawRoundedRect(ctx, 2, -hh + headH + 4, pilW, pilH, 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-hw + 3, -hh + headH + pilH + 10);
          ctx.lineTo(hw - 3, -hh + headH + pilH + 10);
          ctx.stroke();
        } else if (it.kind === "bookshelf") {
          const ticks = Math.max(3, Math.floor(wPx / 18));
          for (let t = 1; t < ticks; t++) {
            const tx = -hw + (wPx * t) / ticks;
            ctx.beginPath();
            ctx.moveTo(tx, -hh + 3);
            ctx.lineTo(tx, hh - 3);
            ctx.stroke();
          }
        } else if (it.kind === "table") {
          drawRoundedRect(ctx, -hw + 6, -hh + 5, wPx - 12, hPx - 10, 4);
          ctx.globalAlpha = 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (it.kind === "rug") {
          drawRoundedRect(ctx, -hw + 8, -hh + 8, wPx - 16, hPx - 16, 4);
          ctx.globalAlpha = 0.45;
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (it.kind === "plant") {
          const r = Math.min(hw, hh) * 0.88;
          for (let a = 0; a < 6; a++) {
            const ang = (a * Math.PI) / 3;
            ctx.beginPath();
            ctx.ellipse(Math.cos(ang) * r * 0.42, Math.sin(ang) * r * 0.42, r * 0.45, r * 0.22, ang, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
        }

        ctx.restore();
      }

      function drawPlanCanvas() {
        const canvas = $("plan-canvas");
        if (!canvas) return;
        const wrap = canvas.parentElement;
        const room = getRoomDims();
        const layout = getActiveLayout();
        if (!layout) return;

        const isDark = document.documentElement.classList.contains("dark");
        const cssW = Math.max(320, wrap.clientWidth - 12);
        const margin = 38;
        const maxH = Math.min(540, Math.max(350, window.innerHeight - 315));
        const scale = Math.min((cssW - margin * 2) / room.w, (maxH - margin * 2) / room.d);
        const cssH = Math.round(room.d * scale + margin * 2);
        const originX = Math.round((cssW - room.w * scale) / 2);
        const originY = margin;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        canvas.style.height = `${cssH}px`;

        state.canvasGeom = { originX, originY, scale, roomW: room.w, roomD: room.d, cssW, cssH };

        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const rc = (state.renderStyle === "sketch" && window.rough) ? window.rough.canvas(canvas) : null;

        const paperBg = rc
          ? (isDark ? "#111622" : "#fbf6ea")
          : (isDark ? "#0d1422" : "#fcfaf5");
        const gridMinor = isDark ? "rgba(96, 165, 250, 0.08)" : "rgba(37, 99, 235, 0.07)";
        const gridMajor = isDark ? "rgba(96, 165, 250, 0.2)" : "rgba(37, 99, 235, 0.16)";
        const textCol = isDark ? "#e2e8f0" : "#151c28";
        const mutedCol = isDark ? "#8ea0b8" : "#5a6678";
        const wallCol = isDark ? "#cbd5e1" : "#1e293b";

        // Drafting paper background
        ctx.fillStyle = paperBg;
        ctx.fillRect(0, 0, cssW, cssH);

        const roomPxW = room.w * scale;
        const roomPxH = room.d * scale;

        if (rc) {
          rc.rectangle(originX, originY, roomPxW, roomPxH, {
            seed: hashSeed("room-wash"),
            roughness: 0.7,
            stroke: "none",
            fill: isDark ? "rgba(148,163,184,0.035)" : "rgba(180,83,9,0.03)",
            fillStyle: "hachure",
            hachureGap: 16,
            hachureAngle: -42,
            fillWeight: 0.7
          });
        }

        // Subtle interior grid
        ctx.save();
        ctx.beginPath();
        ctx.rect(originX, originY, roomPxW, roomPxH);
        ctx.clip();

        for (let ft = 0.5; ft < room.w; ft += 0.5) {
          const px = originX + ft * scale;
          ctx.beginPath();
          ctx.moveTo(px, originY);
          ctx.lineTo(px, originY + roomPxH);
          ctx.strokeStyle = Number.isInteger(ft) ? gridMajor : gridMinor;
          ctx.lineWidth = Number.isInteger(ft) && ft % 5 === 0 ? 1.1 : 0.7;
          ctx.stroke();
        }
        for (let ft = 0.5; ft < room.d; ft += 0.5) {
          const py = originY + ft * scale;
          ctx.beginPath();
          ctx.moveTo(originX, py);
          ctx.lineTo(originX + roomPxW, py);
          ctx.strokeStyle = Number.isInteger(ft) ? gridMajor : gridMinor;
          ctx.lineWidth = Number.isInteger(ft) && ft % 5 === 0 ? 1.1 : 0.7;
          ctx.stroke();
        }

        // Window Sunbeams (optional natural light simulation)
        if (state.showSunbeams) {
          for (const op of (state.data.openings || [])) {
            if (op.kind !== "window") continue;
            const off = (Number(op.offset) || 0) * scale;
            const wid = (Number(op.width) || 3) * scale;
            ctx.save();
            const beamLen = Math.min(roomPxW, roomPxH) * 0.52;
            let grad;
            ctx.beginPath();
            if (op.wall === "south") {
              grad = ctx.createLinearGradient(0, originY + roomPxH, 0, originY + roomPxH - beamLen);
              ctx.moveTo(originX + off, originY + roomPxH);
              ctx.lineTo(originX + off + wid, originY + roomPxH);
              ctx.lineTo(originX + off + wid - beamLen * 0.25, originY + roomPxH - beamLen);
              ctx.lineTo(originX + off - beamLen * 0.25, originY + roomPxH - beamLen);
            } else if (op.wall === "north") {
              grad = ctx.createLinearGradient(0, originY, 0, originY + beamLen);
              ctx.moveTo(originX + off, originY);
              ctx.lineTo(originX + off + wid, originY);
              ctx.lineTo(originX + off + wid + beamLen * 0.25, originY + beamLen);
              ctx.lineTo(originX + off + beamLen * 0.25, originY + beamLen);
            } else if (op.wall === "east") {
              grad = ctx.createLinearGradient(originX + roomPxW, 0, originX + roomPxW - beamLen, 0);
              ctx.moveTo(originX + roomPxW, originY + off);
              ctx.lineTo(originX + roomPxW, originY + off + wid);
              ctx.lineTo(originX + roomPxW - beamLen, originY + off + wid + beamLen * 0.18);
              ctx.lineTo(originX + roomPxW - beamLen, originY + off + beamLen * 0.18);
            } else {
              grad = ctx.createLinearGradient(originX, 0, originX + beamLen, 0);
              ctx.moveTo(originX, originY + off);
              ctx.lineTo(originX, originY + off + wid);
              ctx.lineTo(originX + beamLen, originY + off + wid + beamLen * 0.18);
              ctx.lineTo(originX + beamLen, originY + off + beamLen * 0.18);
            }
            ctx.closePath();
            grad.addColorStop(0, isDark ? "rgba(250, 204, 21, 0.16)" : "rgba(245, 158, 11, 0.19)");
            grad.addColorStop(1, "rgba(245, 158, 11, 0)");
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();

        // Ruler Tick Marks & Architectural Dimension Labels
        ctx.fillStyle = mutedCol;
        ctx.strokeStyle = mutedCol;
        ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        for (let ft = 0; ft <= room.w; ft++) {
          const px = originX + ft * scale;
          const major = ft % 2 === 0 || ft === room.w;
          ctx.beginPath();
          ctx.moveTo(px, originY - (major ? 9 : 5));
          ctx.lineTo(px, originY - 2);
          ctx.lineWidth = major ? 1.2 : 0.8;
          ctx.stroke();
          if (major) ctx.fillText(`${ft}'`, px, originY - 12);
        }
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (let ft = 0; ft <= room.d; ft++) {
          const py = originY + ft * scale;
          const major = ft % 2 === 0 || ft === room.d;
          ctx.beginPath();
          ctx.moveTo(originX - (major ? 9 : 5), py);
          ctx.lineTo(originX - 2, py);
          ctx.lineWidth = major ? 1.2 : 0.8;
          ctx.stroke();
          if (major) ctx.fillText(`${ft}'`, originX - 12, py);
        }

        // Bottom overall room dimension footer
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.font = "700 11px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(`${room.w} ft × ${room.d} ft (${Math.round(room.w * room.d)} sq ft) — ${layout.name}`, originX + roomPxW / 2, originY + roomPxH + 14);

        const analysis = analyzeLayout(layout);

        // 30" (2.5 ft) Walkway Clearance Halos (underneath solid furniture)
        if (state.showHalos) {
          const haloPx = 2.5 * scale;
          for (const it of (layout.items || [])) {
            if (it.isFloor || it.kind === "rug") continue;
            const fp = getItemFootprint(it);
            const ix = originX + fp.x * scale;
            const iy = originY + fp.y * scale;
            const iw = fp.effW * scale;
            const ih = fp.effH * scale;
            ctx.save();
            drawRoundedRect(ctx, ix - haloPx, iy - haloPx, iw + haloPx * 2, ih + haloPx * 2, 12);
            ctx.setLineDash([5, 4]);
            ctx.lineWidth = 1.1;
            ctx.strokeStyle = isDark ? "rgba(74, 222, 128, 0.45)" : "rgba(21, 128, 61, 0.45)";
            ctx.fillStyle = isDark ? "rgba(74, 222, 128, 0.04)" : "rgba(21, 128, 61, 0.04)";
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        // Render Floor Items (Rugs) first, then Solid Items
        const sortedItems = [...(layout.items || [])].sort((a, b) => {
          const af = a.isFloor || a.kind === "rug" ? 0 : 1;
          const bf = b.isFloor || b.kind === "rug" ? 0 : 1;
          if (af !== bf) return af - bf;
          if (a.id === state.selectedItemId) return 1;
          if (b.id === state.selectedItemId) return -1;
          return 0;
        });

        for (const it of sortedItems) {
          const fp = getItemFootprint(it);
          const ix = originX + fp.x * scale;
          const iy = originY + fp.y * scale;
          const iw = fp.effW * scale;
          const ih = fp.effH * scale;
          const cx = ix + iw / 2;
          const cy = iy + ih / 2;
          const isSelected = it.id === state.selectedItemId;
          const isColliding = analysis.collidingIds.has(it.id);

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((fp.rot * Math.PI) / 180);
          drawFurnitureVector(ctx, it, fp.w * scale, fp.h * scale, isDark, isSelected, isColliding, rc);
          ctx.restore();

          // Crisp horizontal readable label + dimensions
          ctx.save();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const labelY = (it.isFloor || it.kind === "rug") ? iy + ih - 14 : cy - 5;
          const dimY = labelY + 12;
          const shortName = (it.name || it.kind).length > 18 ? (it.name || it.kind).slice(0, 17) + "…" : (it.name || it.kind);
          ctx.font = "700 11px -apple-system, BlinkMacSystemFont, sans-serif";
          ctx.fillStyle = isColliding ? (isDark ? "#fda4af" : "#991b1b") : textCol;
          ctx.fillText((it.locked ? "🔒 " : "") + shortName, cx, labelY);
          ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = mutedCol;
          ctx.fillText(`${fp.w}×${fp.h}'`, cx, dimY);
          ctx.restore();

          // Selection bounding box & bottom-right resize handle
          if (isSelected) {
            ctx.save();
            ctx.strokeStyle = isDark ? "#60a5fa" : "#2563eb";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(ix - 3, iy - 3, iw + 6, ih + 6);
            ctx.setLineDash([]);
            if (!it.locked) {
              ctx.fillStyle = isDark ? "#60a5fa" : "#2563eb";
              ctx.strokeStyle = paperBg;
              ctx.lineWidth = 1.5;
              ctx.fillRect(ix + iw - 4, iy + ih - 4, 10, 10);
              ctx.strokeRect(ix + iw - 4, iy + ih - 4, 10, 10);
            }
            ctx.restore();
          }
        }

        // Architectural Room Walls
        ctx.save();
        if (rc) {
          rc.rectangle(originX, originY, roomPxW, roomPxH, {
            seed: hashSeed("walls"),
            stroke: wallCol,
            strokeWidth: 3.4,
            roughness: 1.15,
            bowing: 0.9
          });
        } else {
          ctx.strokeStyle = wallCol;
          ctx.lineWidth = 5;
          ctx.strokeRect(originX, originY, roomPxW, roomPxH);
        }
        ctx.restore();

        // Openings (Windows & Door Swing Quarter-Circle Arcs)
        for (const op of (state.data.openings || [])) {
          const off = (Number(op.offset) || 0) * scale;
          const wid = (Number(op.width) || 3) * scale;
          const isWarn = analysis.doorWarnings.has(op.id);
          ctx.save();
          if (op.kind === "window") {
            ctx.strokeStyle = isDark ? "#38bdf8" : "#0284c7";
            ctx.lineWidth = 6;
            ctx.beginPath();
            if (op.wall === "north") { ctx.moveTo(originX + off, originY); ctx.lineTo(originX + off + wid, originY); }
            else if (op.wall === "south") { ctx.moveTo(originX + off, originY + roomPxH); ctx.lineTo(originX + off + wid, originY + roomPxH); }
            else if (op.wall === "west") { ctx.moveTo(originX, originY + off); ctx.lineTo(originX, originY + off + wid); }
            else { ctx.moveTo(originX + roomPxW, originY + off); ctx.lineTo(originX + roomPxW, originY + off + wid); }
            ctx.stroke();
            ctx.strokeStyle = paperBg;
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (op.kind === "door") {
            // Clear wall threshold gap
            ctx.strokeStyle = paperBg;
            ctx.lineWidth = 8;
            ctx.beginPath();
            if (op.wall === "north") { ctx.moveTo(originX + off, originY); ctx.lineTo(originX + off + wid, originY); }
            else if (op.wall === "south") { ctx.moveTo(originX + off, originY + roomPxH); ctx.lineTo(originX + off + wid, originY + roomPxH); }
            else if (op.wall === "west") { ctx.moveTo(originX, originY + off); ctx.lineTo(originX, originY + off + wid); }
            else { ctx.moveTo(originX + roomPxW, originY + off); ctx.lineTo(originX + roomPxW, originY + off + wid); }
            ctx.stroke();

            const swingCol = isWarn ? (isDark ? "#fb7185" : "#dc2626") : (isDark ? "#f59e0b" : "#b45309");
            const swing = op.swing || "in-right";
            const inward = swing.startsWith("in");
            ctx.strokeStyle = swingCol;
            ctx.lineWidth = 1.6;
            let hx = 0, hy = 0, lx = 0, ly = 0, a1 = 0, a2 = 0, ccw = false, rStart = 0, rStop = Math.PI / 2;
            if (op.wall === "west") {
              hx = originX; hy = originY + off;
              const dir = inward ? 1 : -1;
              lx = hx + wid * dir; ly = hy;
              a1 = inward ? 0 : Math.PI;
              a2 = Math.PI / 2;
              ccw = !inward;
              rStart = inward ? 0 : Math.PI / 2;
              rStop = inward ? Math.PI / 2 : Math.PI;
            } else if (op.wall === "east") {
              hx = originX + roomPxW; hy = originY + off;
              const dir = inward ? -1 : 1;
              lx = hx + wid * dir; ly = hy;
              a1 = inward ? Math.PI : 0;
              a2 = Math.PI / 2;
              ccw = inward;
              rStart = inward ? Math.PI / 2 : 0;
              rStop = inward ? Math.PI : Math.PI / 2;
            } else if (op.wall === "south") {
              hx = originX + off; hy = originY + roomPxH;
              const dir = inward ? -1 : 1;
              lx = hx; ly = hy + wid * dir;
              a1 = inward ? -Math.PI / 2 : Math.PI / 2;
              a2 = 0;
              ccw = !inward;
              rStart = inward ? -Math.PI / 2 : 0;
              rStop = inward ? 0 : Math.PI / 2;
            } else {
              hx = originX + off; hy = originY;
              const dir = inward ? 1 : -1;
              lx = hx; ly = hy + wid * dir;
              a1 = inward ? Math.PI / 2 : -Math.PI / 2;
              a2 = 0;
              ccw = inward;
              rStart = inward ? 0 : -Math.PI / 2;
              rStop = inward ? Math.PI / 2 : 0;
            }
            if (rc) {
              rc.line(hx, hy, lx, ly, { seed: hashSeed(op.id + "leaf"), stroke: swingCol, strokeWidth: 1.7, roughness: 0.9 });
              rc.arc(hx, hy, wid * 2, wid * 2, rStart, rStop, false, {
                seed: hashSeed(op.id + "arc"),
                stroke: swingCol,
                strokeWidth: 1.2,
                roughness: 1.0,
                strokeLineDash: [4, 3]
              });
            } else {
              // Door leaf
              ctx.beginPath();
              ctx.moveTo(hx, hy);
              ctx.lineTo(lx, ly);
              ctx.stroke();
              // Quarter-circle swing arc
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.arc(hx, hy, wid, a1, a2, ccw);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
          ctx.restore();
        }
      }

      // Pointer Interaction for Direct Drag & Resize on Canvas
      function canvasEventToRoomFt(e) {
        const canvas = $("plan-canvas");
        const g = state.canvasGeom;
        if (!canvas || !g) return null;
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        return {
          px, py,
          ftX: (px - g.originX) / g.scale,
          ftY: (py - g.originY) / g.scale
        };
      }

      function hitTestCanvas(pt) {
        const layout = getActiveLayout();
        const g = state.canvasGeom;
        if (!layout || !g || !pt) return null;
        const items = layout.items || [];

        // Check selected item's resize handle first
        if (state.selectedItemId) {
          const sel = items.find((x) => x.id === state.selectedItemId);
          if (sel && !sel.locked) {
            const fp = getItemFootprint(sel);
            const hx = g.originX + (fp.x + fp.effW) * g.scale;
            const hy = g.originY + (fp.y + fp.effH) * g.scale;
            if (Math.abs(pt.px - hx) <= 10 && Math.abs(pt.py - hy) <= 10) {
              return { mode: "resize", item: sel };
            }
          }
        }

        // Check solid items top-down before floor rugs
        const ordered = [...items].sort((a, b) => {
          const af = a.isFloor || a.kind === "rug" ? 0 : 1;
          const bf = b.isFloor || b.kind === "rug" ? 0 : 1;
          if (af !== bf) return bf - af;
          if (a.id === state.selectedItemId) return -1;
          if (b.id === state.selectedItemId) return 1;
          return 0;
        });

        for (const it of ordered) {
          const fp = getItemFootprint(it);
          if (pt.ftX >= fp.x && pt.ftX <= fp.x + fp.effW && pt.ftY >= fp.y && pt.ftY <= fp.y + fp.effH) {
            return { mode: "move", item: it };
          }
        }
        return null;
      }

      function attachCanvasEvents() {
        const canvas = $("plan-canvas");
        if (!canvas) return;

        canvas.onpointerdown = (e) => {
          const pt = canvasEventToRoomFt(e);
          const hit = hitTestCanvas(pt);
          if (!hit) {
            state.selectedItemId = null;
            renderSelectedStrip();
            drawPlanCanvas();
            return;
          }
          state.selectedItemId = hit.item.id;
          renderSelectedStrip();
          drawPlanCanvas();

          if (hit.item.locked) {
            toast(`${hit.item.name} is locked — unlock in the strip below to move`);
            return;
          }
          canvas.setPointerCapture(e.pointerId);
          const fp = getItemFootprint(hit.item);
          state.drag = {
            mode: hit.mode,
            itemId: hit.item.id,
            offsetX: pt.ftX - fp.x,
            offsetY: pt.ftY - fp.y
          };
        };

        canvas.onpointermove = (e) => {
          const pt = canvasEventToRoomFt(e);
          if (!state.drag) {
            const hit = hitTestCanvas(pt);
            canvas.style.cursor = !hit ? "default" : (hit.mode === "resize" ? "nwse-resize" : (hit.item.locked ? "not-allowed" : "grab"));
            return;
          }
          const layout = getActiveLayout();
          const it = layout && (layout.items || []).find((x) => x.id === state.drag.itemId);
          if (!it) return;
          const room = getRoomDims();
          const fp = getItemFootprint(it);

          if (state.drag.mode === "move") {
            const nx = snapVal(pt.ftX - state.drag.offsetX);
            const ny = snapVal(pt.ftY - state.drag.offsetY);
            it.x = Math.max(0, Math.min(Math.max(0, room.w - fp.effW), nx));
            it.y = Math.max(0, Math.min(Math.max(0, room.d - fp.effH), ny));
          } else if (state.drag.mode === "resize") {
            const newEffW = Math.max(1.0, Math.min(room.w - fp.x, snapVal(pt.ftX - fp.x)));
            const newEffH = Math.max(1.0, Math.min(room.d - fp.y, snapVal(pt.ftY - fp.y)));
            if (fp.rot === 90 || fp.rot === 270) {
              it.h = newEffW;
              it.w = newEffH;
            } else {
              it.w = newEffW;
              it.h = newEffH;
            }
          }
          canvas.style.cursor = state.drag.mode === "resize" ? "nwse-resize" : "grabbing";
          markDirty(true);
          drawPlanCanvas();
          updateStatusBadge();
          syncSelectedStripNumbers();
        };

        const endDrag = (e) => {
          if (!state.drag) return;
          state.drag = null;
          canvas.style.cursor = "default";
          try { canvas.releasePointerCapture(e.pointerId); } catch {}
          renderCounts();
          syncPromptOutput();
        };
        canvas.onpointerup = endDrag;
        canvas.onpointercancel = endDrag;
      }

      function rotateSelectedItem() {
        const layout = getActiveLayout();
        if (!layout || !state.selectedItemId) return;
        const it = (layout.items || []).find((x) => x.id === state.selectedItemId);
        if (!it) return;
        if (it.locked) { toast(`${it.name} is locked`); return; }
        const oldFp = getItemFootprint(it);
        const cx = oldFp.x + oldFp.effW / 2;
        const cy = oldFp.y + oldFp.effH / 2;
        it.rot = (oldFp.rot + 90) % 360;
        const newFp = getItemFootprint(it);
        it.x = snapVal(cx - newFp.effW / 2);
        it.y = snapVal(cy - newFp.effH / 2);
        clampItemToRoom(it);
        markDirty(true);
        drawPlanCanvas();
        updateStatusBadge();
        renderCounts();
        renderSelectedStrip();
        syncPromptOutput();
      }

      function updateStatusBadge() {
        const el = $("canvas-status-badge");
        if (!el) return;
        const a = analyzeLayout(getActiveLayout());
        if (a.overlapCount === 0) {
          el.className = "chip chip-ok";
          el.textContent = `✓ 0 Overlaps · ${a.utilPct}% Floor Used`;
        } else {
          el.className = "chip chip-warn";
          el.textContent = `⚠ ${a.overlapCount} ${a.overlapCount === 1 ? "Overlap" : "Overlaps"} · ${a.utilPct}% Used`;
        }
      }

      function syncSelectedStripNumbers() {
        const layout = getActiveLayout();
        const it = layout && (layout.items || []).find((x) => x.id === state.selectedItemId);
        if (!it) return;
        if ($("sel-w")) $("sel-w").value = it.w;
        if ($("sel-h")) $("sel-h").value = it.h;
      }

      function renderSelectedStrip() {
        const strip = $("selected-strip");
        if (!strip) return;
        const layout = getActiveLayout();
        const it = layout && (layout.items || []).find((x) => x.id === state.selectedItemId);
        if (!it) {
          strip.innerHTML = `
            <div style="font-size:12.5px;color:var(--muted);">
              Click any piece on the drafting canvas to drag, pull its bottom-right corner handle to resize, or press <strong>R</strong> to rotate 90°.
            </div>
            <div style="font-size:12px;color:var(--faint);">Grid snap: ${state.snapGrid ? "0.5 ft ON" : "Free"}</div>
          `;
          return;
        }
        strip.innerHTML = `
          <div class="sel-fields">
            <input id="sel-name" class="input" style="width:155px;font-weight:650;" value="${esc(it.name || "")}" aria-label="Item name" />
            <span class="mini-lbl">W</span>
            <input id="sel-w" type="number" min="1" max="30" step="0.5" class="input" style="width:66px;" value="${Number(it.w) || 2}" aria-label="Width in feet" />
            <span class="mini-lbl">× D</span>
            <input id="sel-h" type="number" min="1" max="30" step="0.5" class="input" style="width:66px;" value="${Number(it.h) || 2}" aria-label="Depth in feet" />
            <span class="mini-lbl">ft</span>
            <input id="sel-note" class="input" style="flex:1;min-width:150px;" value="${esc(it.note || "")}" placeholder="Spatial note (e.g. clearance, outlet)…" aria-label="Item note" />
          </div>
          <div class="sel-actions">
            <button type="button" class="btn btn-sm" id="btn-sel-rotate" ${it.locked ? "disabled" : ""} title="Shortcut: R">↻ Rotate 90°</button>
            <button type="button" class="btn btn-sm" id="btn-sel-dup">⧉ Duplicate</button>
            <button type="button" class="btn btn-sm ${it.locked ? "btn-soft" : ""}" id="btn-sel-lock">${it.locked ? "🔒 Locked" : "🔓 Lock"}</button>
            <button type="button" class="btn btn-sm btn-ghost" style="color:var(--coral);" id="btn-sel-del">Delete</button>
          </div>
        `;

        $("sel-name").oninput = (e) => { it.name = e.target.value; markDirty(true); drawPlanCanvas(); syncPromptOutput(); };
        $("sel-w").oninput = (e) => {
          if (it.locked) return;
          it.w = Math.max(0.5, Number(e.target.value) || 1);
          clampItemToRoom(it);
          markDirty(true); drawPlanCanvas(); updateStatusBadge(); renderCounts(); syncPromptOutput();
        };
        $("sel-h").oninput = (e) => {
          if (it.locked) return;
          it.h = Math.max(0.5, Number(e.target.value) || 1);
          clampItemToRoom(it);
          markDirty(true); drawPlanCanvas(); updateStatusBadge(); renderCounts(); syncPromptOutput();
        };
        $("sel-note").oninput = (e) => { it.note = e.target.value; markDirty(true); syncPromptOutput(); };
        $("btn-sel-rotate").onclick = rotateSelectedItem;
        $("btn-sel-lock").onclick = () => {
          it.locked = !it.locked;
          markDirty(true);
          drawPlanCanvas();
          renderSelectedStrip();
          syncPromptOutput();
          toast(it.locked ? `${it.name} locked (AI won't move it)` : `${it.name} unlocked`);
        };
        $("btn-sel-dup").onclick = () => {
          const copy = Object.assign({}, it, {
            id: "FURN-" + Date.now().toString().slice(-5),
            name: it.name + " (Copy)",
            x: snapVal(it.x + 1),
            y: snapVal(it.y + 1),
            locked: false
          });
          clampItemToRoom(copy);
          layout.items.push(copy);
          state.selectedItemId = copy.id;
          markDirty(true);
          drawPlanCanvas();
          updateStatusBadge();
          renderCounts();
          renderSelectedStrip();
          syncPromptOutput();
        };
        $("btn-sel-del").onclick = () => {
          layout.items = (layout.items || []).filter((x) => x.id !== it.id);
          state.selectedItemId = null;
          markDirty(true);
          drawPlanCanvas();
          updateStatusBadge();
          renderCounts();
          renderSelectedStrip();
          syncPromptOutput();
          toast(`Removed ${it.name}`);
        };
      }

      function renderMain() {
        const d = state.data || {};
        const host = $("main-host");
        const layouts = d.layouts || [];
        const active = getActiveLayout();
        const room = getRoomDims();

        if (state.tab === "board") {
          host.innerHTML = `
            <div class="board-shell">
              <div class="canvas-controls" id="canvas-controls">
                <div class="layout-pills">
                  ${layouts.map((l) => `
                    <button type="button" class="layout-pill ${active && l.id === active.id ? "active" : ""}" data-switch-layout="${esc(l.id)}">
                      ${esc(l.name)}
                    </button>
                  `).join("")}
                  <button type="button" class="btn btn-sm" id="btn-clone-layout">+ Clone Layout</button>
                  ${layouts.length > 1 ? `<button type="button" class="btn btn-sm btn-ghost" id="btn-del-layout" title="Delete active layout">✕</button>` : ""}
                </div>
                <div class="controls-right">
                  <button type="button" class="btn btn-sm btn-toggle ${state.renderStyle === "sketch" ? "active" : ""}" id="btn-toggle-style">${state.renderStyle === "sketch" ? "✏️ Sketch (Rough.js)" : "📐 Blueprint"}</button>
                  <button type="button" class="btn btn-sm btn-toggle ${state.snapGrid ? "active" : ""}" id="btn-toggle-snap">Grid Snap (0.5 ft)</button>
                  <button type="button" class="btn btn-sm btn-toggle ${state.showHalos ? "active" : ""}" id="btn-toggle-halos">Walkway Halos (30&quot;)</button>
                  <button type="button" class="btn btn-sm btn-toggle ${state.showSunbeams ? "active" : ""}" id="btn-toggle-sun">☀ Sunbeams</button>
                  <span class="chip" id="canvas-status-badge"></span>
                  <button type="button" class="btn btn-sm btn-soft" id="btn-export-png">📸 Export PNG</button>
                </div>
              </div>

              <div class="canvas-stage">
                <canvas id="plan-canvas"></canvas>
              </div>

              <div class="selected-strip" id="selected-strip"></div>

              <div class="furniture-dock" id="furniture-dock">
                <span class="mini-lbl" style="margin-right:4px;">Drop Furniture:</span>
                ${FURNITURE_CATALOG.map((item, idx) => `
                  <button type="button" class="dock-chip" data-add-furn="${idx}">${esc(item.label)}</button>
                `).join("")}
              </div>
            </div>
          `;

          updateStatusBadge();
          renderSelectedStrip();
          attachCanvasEvents();
          drawPlanCanvas();

          host.querySelectorAll("[data-switch-layout]").forEach((btn) => {
            btn.onclick = () => {
              d.project.activeLayoutId = btn.getAttribute("data-switch-layout");
              state.selectedItemId = null;
              markDirty(true);
              renderCounts();
              renderMain();
              syncPromptOutput();
            };
          });

          $("btn-clone-layout").onclick = () => {
            if (!active) return;
            const letter = String.fromCharCode(65 + layouts.length);
            const newId = "LAY-" + letter + "-" + Date.now().toString().slice(-3);
            const cloned = JSON.parse(JSON.stringify(active));
            cloned.id = newId;
            cloned.name = `Layout ${letter}: Variant`;
            cloned.items = (cloned.items || []).map((it, i) => Object.assign({}, it, { id: `FURN-${Date.now().toString().slice(-3)}-${i}` }));
            layouts.push(cloned);
            d.project.activeLayoutId = newId;
            state.selectedItemId = null;
            markDirty(true);
            renderCounts();
            renderMain();
            syncPromptOutput();
            toast(`Cloned ${active.name}`);
          };

          if ($("btn-del-layout")) {
            $("btn-del-layout").onclick = () => {
              if (layouts.length <= 1 || !active) return;
              const removedName = active.name;
              d.layouts = layouts.filter((l) => l.id !== active.id);
              d.project.activeLayoutId = d.layouts[0].id;
              state.selectedItemId = null;
              markDirty(true);
              renderCounts();
              renderMain();
              syncPromptOutput();
              toast(`Removed ${removedName}`);
            };
          }

          $("btn-toggle-style").onclick = () => {
            state.renderStyle = state.renderStyle === "sketch" ? "blueprint" : "sketch";
            const btn = $("btn-toggle-style");
            btn.classList.toggle("active", state.renderStyle === "sketch");
            btn.textContent = state.renderStyle === "sketch" ? "✏️ Sketch (Rough.js)" : "📐 Blueprint";
            drawPlanCanvas();
            toast(state.renderStyle === "sketch" ? "Rough.js architectural sketch mode enabled" : "Crisp CAD blueprint mode enabled");
          };
          $("btn-toggle-snap").onclick = () => {
            state.snapGrid = !state.snapGrid;
            $("btn-toggle-snap").classList.toggle("active", state.snapGrid);
            renderSelectedStrip();
          };
          $("btn-toggle-halos").onclick = () => {
            state.showHalos = !state.showHalos;
            $("btn-toggle-halos").classList.toggle("active", state.showHalos);
            drawPlanCanvas();
          };
          $("btn-toggle-sun").onclick = () => {
            state.showSunbeams = !state.showSunbeams;
            $("btn-toggle-sun").classList.toggle("active", state.showSunbeams);
            drawPlanCanvas();
          };
          $("btn-export-png").onclick = () => {
            const canvas = $("plan-canvas");
            if (!canvas) return;
            const url = canvas.toDataURL("image/png");
            const a = document.createElement("a");
            a.href = url;
            a.download = `${SLATE_ID}-${(active && active.id ? active.id.toLowerCase() : "layout")}.png`;
            a.click();
            toast(state.renderStyle === "sketch" ? "Exported Rough.js sketch PNG" : "Exported crisp blueprint PNG");
          };

          host.querySelectorAll("[data-add-furn]").forEach((btn) => {
            btn.onclick = () => {
              if (!active) return;
              const tmpl = FURNITURE_CATALOG[Number(btn.getAttribute("data-add-furn"))];
              if (!tmpl) return;
              const count = (active.items || []).length;
              const x = snapVal(Math.max(0.5, Math.min(room.w - tmpl.w, (room.w - tmpl.w) / 2 + (count % 3 - 1) * 0.5)));
              const y = snapVal(Math.max(0.5, Math.min(room.d - tmpl.h, (room.d - tmpl.h) / 2 + (count % 3 - 1) * 0.5)));
              const newItem = {
                id: "FURN-" + Date.now().toString().slice(-5),
                name: tmpl.name,
                kind: tmpl.kind,
                x, y,
                w: tmpl.w,
                h: tmpl.h,
                rot: 0,
                color: tmpl.color,
                locked: false,
                isFloor: !!tmpl.isFloor,
                note: ""
              };
              active.items = active.items || [];
              active.items.push(newItem);
              state.selectedItemId = newItem.id;
              markDirty(true);
              drawPlanCanvas();
              updateStatusBadge();
              renderCounts();
              renderSelectedStrip();
              syncPromptOutput();
              toast(`Dropped ${tmpl.name} onto canvas`);
            };
          });
        } else {
          const analysis = analyzeLayout(active);
          const items = (active && active.items) || [];
          const rules = d.guardrails || [];
          host.innerHTML = `
            <section class="summary-strip" aria-label="Room and layout fit metrics">
              <div class="summary-card">
                <div class="mini-lbl">Active Layout</div>
                <div class="summary-val" style="font-size:17px;">${esc(active ? active.name : "None")}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${items.length} total pieces</div>
              </div>
              <div class="summary-card">
                <div class="mini-lbl">Room Footprint</div>
                <div class="summary-val">${room.w}' × ${room.d}'</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${Math.round(analysis.roomArea)} sq ft interior</div>
              </div>
              <div class="summary-card">
                <div class="mini-lbl">Floor Utilization</div>
                <div class="summary-val">${analysis.utilPct}%</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${100 - analysis.utilPct}% open walking space</div>
              </div>
              <div class="summary-card">
                <div class="mini-lbl">Clearance &amp; Fit</div>
                <div class="summary-val" style="color:${analysis.overlapCount ? "var(--coral)" : "var(--sage)"};">${analysis.overlapCount === 0 ? "✓ Clear" : `${analysis.overlapCount} Issues`}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">${analysis.overlapCount === 0 ? "Zero solid or door conflicts" : "Adjust flagged items on board"}</div>
              </div>
            </section>

            <section class="panel" style="margin-bottom:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
                <div>
                  <h2 style="margin:0;font-size:17px;letter-spacing:-0.015em;">Furniture Inventory &amp; Dimension Fit</h2>
                  <div style="font-size:13px;color:var(--muted);margin-top:2px;">Exact coordinates, rotation, clearance warnings, and lock status for <strong>${esc(active ? active.name : "")}</strong>.</div>
                </div>
                <button type="button" class="btn btn-sm btn-soft" id="btn-fit-ask-ai">🛋️ Verify Fit &amp; Build Shopping List</button>
              </div>
              <div class="fit-table-wrap">
                <table class="fit-table">
                  <thead>
                    <tr>
                      <th>Piece</th>
                      <th>Size (W × D)</th>
                      <th>Position (X, Y)</th>
                      <th>Rot</th>
                      <th>Fit Status</th>
                      <th>Spatial Note</th>
                      <th>Lock</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    ${items.length ? items.map((it) => {
                      const warns = analysis.itemWarnings.get(it.id) || [];
                      return `
                        <tr>
                          <td><strong>${esc(it.name)}</strong><div style="font-size:11.5px;color:var(--faint);">${esc(it.kind)}${it.isFloor ? " · floor" : ""}</div></td>
                          <td style="font-family:var(--font-mono);">${it.w}' × ${it.h}'</td>
                          <td style="font-family:var(--font-mono);">(${Number(it.x).toFixed(1)}, ${Number(it.y).toFixed(1)})</td>
                          <td style="font-family:var(--font-mono);">${it.rot || 0}°</td>
                          <td>${warns.length ? `<span class="chip chip-warn">⚠ ${esc(warns[0])}</span>` : `<span class="chip chip-ok">✓ Clear</span>`}</td>
                          <td><input class="input" style="width:100%;min-width:170px;padding:5px 8px;" data-fit-note="${esc(it.id)}" value="${esc(it.note || "")}" placeholder="Add note…" /></td>
                          <td><button type="button" class="btn btn-sm ${it.locked ? "btn-soft" : ""}" data-fit-lock="${esc(it.id)}">${it.locked ? "🔒 Locked" : "🔓 Open"}</button></td>
                          <td><button type="button" class="btn btn-sm" data-fit-locate="${esc(it.id)}">Canvas →</button></td>
                        </tr>
                      `;
                    }).join("") : `<tr><td colspan="8" style="text-align:center;color:var(--faint);padding:24px;">No furniture placed in this layout yet.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </section>

            <section class="panel" style="display:flex;flex-direction:column;gap:12px;">
              <div>
                <h2 style="margin:0;font-size:17px;letter-spacing:-0.015em;">Spatial Design Rules</h2>
                <div style="font-size:13px;color:var(--muted);margin-top:2px;">Included automatically whenever you ask AI to optimize flow or create alternate layouts.</div>
              </div>
              <div style="display:grid;gap:8px;">
                ${rules.map((g, i) => `
                  <div class="rule-item">
                    <span><strong>#${i + 1}</strong> ${esc(typeof g === "string" ? g : g.rule || "")}</span>
                    <button type="button" class="btn btn-sm btn-ghost" data-del-rule="${i}">✕</button>
                  </div>
                `).join("")}
              </div>
              <div style="display:flex;gap:8px;">
                <input id="new-rule-input" class="input" style="flex:1;" placeholder="Add a spatial rule (e.g. keep sofa under 88 in wide)…" />
                <button type="button" class="btn btn-primary" id="btn-add-rule">+ Add Rule</button>
              </div>
            </section>
          `;

          $("btn-fit-ask-ai").onclick = () => {
            state.promptMode = "shopping-list";
            openAiModal(true);
          };
          host.querySelectorAll("[data-fit-note]").forEach((inp) => {
            inp.oninput = (e) => {
              const it = items.find((x) => x.id === inp.getAttribute("data-fit-note"));
              if (it) { it.note = e.target.value; markDirty(true); syncPromptOutput(); }
            };
          });
          host.querySelectorAll("[data-fit-lock]").forEach((btn) => {
            btn.onclick = () => {
              const it = items.find((x) => x.id === btn.getAttribute("data-fit-lock"));
              if (it) { it.locked = !it.locked; markDirty(true); renderMain(); syncPromptOutput(); }
            };
          });
          host.querySelectorAll("[data-fit-locate]").forEach((btn) => {
            btn.onclick = () => {
              state.selectedItemId = btn.getAttribute("data-fit-locate");
              setTab("board");
            };
          });
          host.querySelectorAll("[data-del-rule]").forEach((btn) => {
            btn.onclick = () => {
              const idx = Number(btn.getAttribute("data-del-rule"));
              d.guardrails = (d.guardrails || []).filter((_, i) => i !== idx);
              markDirty(true); renderMain(); syncSettingsInputs(); syncPromptOutput();
            };
          });
          $("btn-add-rule").onclick = () => {
            const val = ($("new-rule-input").value || "").trim();
            if (!val) return;
            d.guardrails = d.guardrails || [];
            d.guardrails.push(val);
            markDirty(true); renderMain(); syncSettingsInputs(); syncPromptOutput();
          };
        }
      }

      // Prompt Building & Ask AI Modal
      function buildInstallPrompt() {
        return `Read \`floorplan-studio.html\` (\`<script id="llm-install-instructions">\`) and follow \`## INSTALL\`: populate \`floorplan-studio.js\` with my room dimensions, openings, furniture items, and spatial rules, validate JSON, and return a clickable \`file://\` link.`;
      }

      function buildRemixPrompt() {
        return [
          `Customize \`floorplan-studio.html\` directly (single-file Agent Slate, Spec v1.0).`,
          ``,
          `Rules:`,
          `1. Preserve the offline CSP (\`meta[http-equiv="Content-Security-Policy"]\`), \`#agent-slate-manifest\`, \`#llm-install-instructions\`, and the \`<!-- agent-slate:vendor:start -->\` zone (providing read-only global \`window.rough\`).`,
          `2. Make UI, styling, or behavior edits strictly inside the clearly marked HTML/CSS/JS zones (\`<!-- SLATE:BODY -->\`, \`/* SLATE:STYLE */\`, \`/* SLATE:APP */\`), keeping the \`window.__AGENT_SLATES__["floorplan-studio"]\` data contract intact so \`floorplan-studio.js\` stays compatible.`,
          `3. If editing inside a source-backed repo (\`src/floorplan-studio/\`), prefer editing those source files and running \`node scripts/pack-slate.mjs --slate floorplan-studio\` — otherwise edit \`floorplan-studio.html\` directly in-place and run \`node scripts/validate-slate.mjs floorplan-studio.html\`.`,
          ``,
          `Here is what I want to change:`
        ].join("\n");
      }

      function compilePrompt() {
        const d = state.data || {};
        const room = getRoomDims();
        const active = getActiveLayout();
        const analysis = analyzeLayout(active);
        const lines = [];

        if (state.promptMode === "optimize-flow") {
          lines.push(`# Optimize Traffic Flow & Clear Overlaps — ${(d.project && d.project.name) || "Room Plan"}`, "");
          lines.push(`Room dimensions: ${room.w} ft × ${room.d} ft (${Math.round(analysis.roomArea)} sq ft). Active layout: **${active ? active.name : "Layout A"}** (${analysis.overlapCount} overlap/door issues detected).`);
          lines.push("Adjust ONLY unlocked furniture (`locked: false`) to clear any overlaps, respect door swing arcs, and maintain 30-inch (2.5 ft) walkways. Do NOT move items with `locked: true`.");
          lines.push("End with ONE fenced `json` code block containing `{ \"layouts\": [{ \"id\": \"" + (active ? active.id : "LAY-A") + "\", \"items\": [...] }] }` preserving existing `id`s so I can click **Paste AI Reply**.");
        } else if (state.promptMode === "alt-layout") {
          lines.push(`# Generate Alternate Layout — ${(d.project && d.project.name) || "Room Plan"}`, "");
          lines.push(`Using the exact same ${room.w} ft × ${room.d} ft room and openings, propose an alternate furniture arrangement (e.g. Hosting vs WFH focus) keeping all \`locked: true\` pieces fixed.`);
          lines.push("End with ONE fenced `json` code block containing `{ \"layouts\": [{ \"id\": \"LAY-ALT\", \"name\": \"Layout: AI Variant\", \"description\": \"...\", \"items\": [...] }] }` so I can click **Paste AI Reply** to add it as a layout pill.");
        } else if (state.promptMode === "shopping-list") {
          lines.push(`# Dimension Verification & Shopping List — ${(d.project && d.project.name) || "Room Plan"}`, "");
          lines.push(`Verify proportions, rug sizing, lighting, and clearances for **${active ? active.name : "the active layout"}** (${room.w} ft × ${room.d} ft), and build a clean furniture shopping checklist with target W × D measurements in feet & inches.`);
          lines.push("Optionally end with ONE fenced `json` block refining any item `note` or dimensions.");
        } else {
          lines.push(`# Spatial Floorplan Critique — ${(d.project && d.project.name) || "Room Plan"}`, "");
          lines.push(`Room size: ${room.w} ft × ${room.d} ft. Compare my layouts for sightlines, daylight/glare, and circulation.`);
          lines.push("End with ONE fenced `json` code block containing `{ \"layouts\": [...] }` (preserving matching `id`s) for any suggested coordinate updates.");
        }

        if (state.extraNote.trim()) {
          lines.push("", "## My Focus / Constraint", state.extraNote.trim());
        }
        if (state.includeRules && (d.guardrails || []).length) {
          lines.push("", "## Spatial Design Rules");
          d.guardrails.forEach((g, i) => lines.push(`- **#${i + 1}:** ${typeof g === "string" ? g : g.rule || ""}`));
        }
        lines.push("", "## Room Openings & Layouts (JSON)", "```json", JSON.stringify({
          room: { widthFt: room.w, depthFt: room.d },
          openings: d.openings || [],
          layouts: d.layouts || []
        }, null, 2), "```");
        return lines.join("\n");
      }

      function syncPromptOutput() {
        const text = compilePrompt();
        $("prompt-output").value = text;
        const active = getActiveLayout();
        const count = active ? (active.items || []).length : 0;
        $("prompt-stats").textContent = `${count} pieces · ${(state.data && state.data.layouts ? state.data.layouts.length : 0)} layouts · ${text.length.toLocaleString()} chars`;
      }

      function openAiModal(open) {
        state.aiOpen = !!open;
        $("ai-modal").classList.toggle("open", state.aiOpen);
        if (state.aiOpen) {
          $("prompt-modes").querySelectorAll("[data-mode]").forEach((b) => {
            b.classList.toggle("active", b.dataset.mode === state.promptMode);
          });
          syncPromptOutput();
        }
      }

      function openPasteModal() {
        $("paste-input").value = "";
        state.parsedPaste = null;
        $("paste-preview").textContent = "Waiting for reply…";
        $("paste-preview").className = "chip";
        $("btn-apply-paste").disabled = true;
        $("paste-modal").classList.add("open");
        setTimeout(() => $("paste-input").focus(), 20);
      }

      // Settings Drawer
      function syncSettingsInputs() {
        const d = state.data || {};
        const proj = d.project || {};
        const ui = mergedUi();
        if ($("set-room-width")) $("set-room-width").value = proj.roomWidth || 18;
        if ($("set-room-depth")) $("set-room-depth").value = proj.roomDepth || 14;
        if ($("set-project-name")) $("set-project-name").value = proj.name || "";
        if ($("ui-title")) $("ui-title").value = ui.title || "Floorplan Sketchpad";
        if ($("ui-tint")) $("ui-tint").value = ui.surfaceTint || "warm";
        if ($("ui-mode")) $("ui-mode").value = ui.defaultMode || "light";
        if ($("ui-density")) $("ui-density").value = ui.density || "comfortable";
        if ($("ui-accent")) {
          const acc = ui.accentColor || "#2563eb";
          $("ui-accent").value = /^#[0-9a-f]{6}$/i.test(acc) ? acc : "#2563eb";
        }
        const rulesHost = $("set-rules-list");
        if (rulesHost) {
          const rules = d.guardrails || [];
          rulesHost.innerHTML = rules.map((g, i) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:9px;background:var(--surface-2);font-size:12px;">
              <span>${esc(typeof g === "string" ? g : g.rule || "")}</span>
              <button type="button" class="btn btn-sm btn-ghost" style="padding:1px 6px;" data-set-del-rule="${i}">✕</button>
            </div>
          `).join("") || `<div style="font-size:12px;color:var(--faint);">No spatial rules yet.</div>`;
        }
      }

      function renderPresets() {
        $("ui-presets").innerHTML = UI_PRESETS.map((p, idx) => `
          <button type="button" class="preset-btn" data-ui-preset="${idx}">
            <span class="preset-swatch" style="background:${esc(p.accentColor)};"></span>
            ${esc(p.name)}
          </button>
        `).join("");
      }

      function openSettings(open) {
        state.settingsOpen = !!open;
        $("settings-backdrop").classList.toggle("open", state.settingsOpen);
        if (state.settingsOpen) {
          renderPresets();
          syncSettingsInputs();
        }
      }

      // Quick Jump (Cmd+K)
      function renderCmdResults(q) {
        const active = getActiveLayout();
        const term = String(q || "").trim().toLowerCase();
        const entries = [
          { label: "Ask AI: Optimize traffic flow & clear overlaps", kind: "action", act: "ask-ai" },
          { label: "Paste AI Reply (ChatGPT / Claude)", kind: "action", act: "paste" },
          { label: "Export Blueprint PNG", kind: "action", act: "png" },
          { label: "Open Furniture & Fit Table", kind: "action", act: "items" },
          { label: "Open Preferences & Room Dimensions", kind: "action", act: "settings" },
          { label: "Save floorplan-studio.js", kind: "action", act: "save" },
          { label: "✨ Remix with AI (Copy Direct-Edit Prompt)", kind: "action", act: "remix" },
          { label: "Toggle Light / Dark Blueprint", kind: "action", act: "theme" },
          { label: "Start Guided Tour (?)", kind: "action", act: "tour" }
        ];
        ((active && active.items) || []).forEach((it) => {
          entries.push({ label: `${it.name} (${it.w}×${it.h}'${it.locked ? ", locked" : ""})`, kind: "item", id: it.id });
        });
        const list = term ? entries.filter((x) => x.label.toLowerCase().includes(term)) : entries.slice(0, 10);
        $("cmd-results").innerHTML = list.slice(0, 12).map((x) => `
          <div class="cmd-item" data-cmd-kind="${esc(x.kind)}" data-cmd-id="${esc(x.id || "")}" data-cmd-act="${esc(x.act || "")}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(x.label)}</span>
            <span class="chip" style="font-size:11px;padding:2px 8px;">${esc(x.kind)}</span>
          </div>
        `).join("") || `<div style="padding:16px;color:var(--faint);text-align:center;">No matches found</div>`;
      }

      function openCmd() {
        renderCmdResults("");
        $("cmd-modal").classList.add("open");
        $("cmd-input").value = "";
        setTimeout(() => $("cmd-input").focus(), 20);
      }

      function renderAll() {
        $("demo-banner").classList.toggle("visible", state.isDemo);
        applyBranding();
        renderCounts();
        renderMain();
        syncPromptOutput();
        syncSettingsInputs();
      }

      // Event Delegation
      document.addEventListener("click", (e) => {
        const nav = e.target.closest(".nav-tab[data-tab]");
        if (nav) { setTab(nav.dataset.tab); return; }

        const delRule = e.target.closest("[data-set-del-rule]");
        if (delRule) {
          const idx = Number(delRule.getAttribute("data-set-del-rule"));
          state.data.guardrails = (state.data.guardrails || []).filter((_, i) => i !== idx);
          markDirty(true);
          syncSettingsInputs();
          if (state.tab === "items") renderMain();
          syncPromptOutput();
          return;
        }

        const cmd = e.target.closest(".cmd-item");
        if (cmd) {
          $("cmd-modal").classList.remove("open");
          const kind = cmd.dataset.cmdKind;
          if (kind === "action") {
            const act = cmd.dataset.cmdAct;
            if (act === "ask-ai") openAiModal(true);
            else if (act === "paste") openPasteModal();
            else if (act === "png") { setTab("board"); if ($("btn-export-png")) $("btn-export-png").click(); }
            else if (act === "items") setTab("items");
            else if (act === "settings") openSettings(true);
            else if (act === "save") saveSlateJs();
            else if (act === "remix") copyText(buildRemixPrompt(), "Remix prompt copied");
            else if (act === "theme") $("btn-theme").click();
            else if (act === "tour") startTour();
          } else if (kind === "item") {
            state.selectedItemId = cmd.dataset.cmdId;
            setTab("board");
          }
        }
      });

      // Topbar & Modals
      $("btn-ask-ai").onclick = () => openAiModal(true);
      $("btn-close-ai").onclick = () => openAiModal(false);
      $("ai-modal").onclick = (e) => { if (e.target === $("ai-modal")) openAiModal(false); };

      $("prompt-modes").onclick = (e) => {
        const b = e.target.closest("[data-mode]");
        if (!b) return;
        state.promptMode = b.dataset.mode;
        $("prompt-modes").querySelectorAll("[data-mode]").forEach((x) => x.classList.toggle("active", x === b));
        syncPromptOutput();
      };
      $("chk-include-rules").onchange = (e) => { state.includeRules = e.target.checked; syncPromptOutput(); };
      $("prompt-extra").oninput = (e) => { state.extraNote = e.target.value; syncPromptOutput(); };
      $("btn-select-prompt").onclick = () => $("prompt-output").select();
      $("btn-copy-prompt").onclick = () => copyText($("prompt-output").value, "Prompt copied — paste into ChatGPT or Claude");

      $("btn-paste-reply").onclick = openPasteModal;
      $("btn-close-paste").onclick = $("btn-cancel-paste").onclick = () => $("paste-modal").classList.remove("open");
      $("paste-modal").onclick = (e) => { if (e.target === $("paste-modal")) $("paste-modal").classList.remove("open"); };
      $("paste-input").oninput = (e) => {
        const obj = extractJsonFromReply(e.target.value);
        if (!obj) {
          state.parsedPaste = null;
          $("paste-preview").textContent = "No valid JSON object found yet…";
          $("paste-preview").className = "chip chip-warn";
          $("btn-apply-paste").disabled = true;
          return;
        }
        const merged = mergeIncomingPatch(state.data, obj);
        state.parsedPaste = merged;
        $("paste-preview").textContent = `Ready · ${merged.summary}`;
        $("paste-preview").className = "chip chip-ok";
        $("btn-apply-paste").disabled = false;
      };
      $("btn-apply-paste").onclick = () => {
        if (!state.parsedPaste) return;
        state.data = state.parsedPaste.nextData;
        markDirty(true);
        $("paste-modal").classList.remove("open");
        openAiModal(false);
        renderAll();
        toast(`Applied updates (${state.parsedPaste.summary})`);
      };

      // Settings Drawer
      $("btn-open-settings").onclick = () => openSettings(true);
      $("btn-close-settings").onclick = () => openSettings(false);
      $("settings-backdrop").onclick = (e) => { if (e.target === $("settings-backdrop")) openSettings(false); };

      $("btn-save-js").onclick = saveSlateJs;
      $("btn-open-file").onclick = openSlateFile;
      $("btn-export").onclick = () => {
        const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "floorplan-studio.json";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Exported floorplan-studio.json");
      };
      $("btn-theme").onclick = () => {
        const dark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem(`agent-slate-theme:${SLATE_ID}`, dark ? "dark" : "light"); } catch {}
        applyBranding(dark ? "dark" : "light");
        if (state.tab === "board") drawPlanCanvas();
      };
      $("btn-reset-draft").onclick = () => {
        clearBrowserDraft();
        loadInitialData();
        state.selectedItemId = null;
        renderAll();
        toast("Browser draft reset");
      };
      $("btn-copy-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      if ($("btn-copy-remix")) $("btn-copy-remix").onclick = () => copyText(buildRemixPrompt(), "Remix prompt copied");
      $("btn-banner-install").onclick = () => copyText(buildInstallPrompt(), "Install prompt copied");
      $("file-import").onchange = (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => loadFileText(r.result, f.name, null);
        r.readAsText(f);
        e.target.value = "";
      };

      const setUiKey = (key, val, overrideMode) => {
        state.data.project = state.data.project || {};
        state.data.project.ui = state.data.project.ui || {};
        state.data.project.ui[key] = val;
        if (key === "accentColor") state.data.project.ui.faviconColor = val;
        markDirty(true);
        applyBranding(overrideMode);
        if (state.tab === "board") drawPlanCanvas();
      };
      $("ui-title").oninput = (e) => setUiKey("title", e.target.value);
      $("ui-tint").onchange = (e) => setUiKey("surfaceTint", e.target.value);
      $("ui-accent").oninput = (e) => setUiKey("accentColor", e.target.value);
      $("ui-density").onchange = (e) => { state._densityTouched = false; setUiKey("density", e.target.value); };
      $("ui-mode").onchange = (e) => {
        try { localStorage.removeItem(`agent-slate-theme:${SLATE_ID}`); } catch {}
        setUiKey("defaultMode", e.target.value, e.target.value);
      };
      $("ui-presets").onclick = (e) => {
        const b = e.target.closest("[data-ui-preset]");
        if (!b) return;
        const p = UI_PRESETS[Number(b.dataset.uiPreset)];
        if (!p) return;
        try { localStorage.removeItem(`agent-slate-theme:${SLATE_ID}`); } catch {}
        state.data.project = state.data.project || {};
        state.data.project.ui = Object.assign({}, state.data.project.ui || {}, {
          accentColor: p.accentColor,
          faviconColor: p.accentColor,
          surfaceTint: p.surfaceTint,
          defaultMode: p.defaultMode
        });
        markDirty(true);
        applyBranding(p.defaultMode);
        syncSettingsInputs();
        if (state.tab === "board") drawPlanCanvas();
        toast(`Applied ${p.name}`);
      };

      $("set-room-width").oninput = (e) => {
        state.data.project.roomWidth = Math.max(6, Math.min(60, Number(e.target.value) || 18));
        const active = getActiveLayout();
        if (active) (active.items || []).forEach(clampItemToRoom);
        markDirty(true);
        if (state.tab === "board") { drawPlanCanvas(); updateStatusBadge(); }
        else renderMain();
        renderCounts();
        syncPromptOutput();
      };
      $("set-room-depth").oninput = (e) => {
        state.data.project.roomDepth = Math.max(6, Math.min(60, Number(e.target.value) || 14));
        const active = getActiveLayout();
        if (active) (active.items || []).forEach(clampItemToRoom);
        markDirty(true);
        if (state.tab === "board") { drawPlanCanvas(); updateStatusBadge(); }
        else renderMain();
        renderCounts();
        syncPromptOutput();
      };
      $("set-project-name").oninput = (e) => {
        state.data.project.name = e.target.value;
        markDirty(true);
        syncPromptOutput();
      };
      $("btn-set-add-rule").onclick = () => {
        const val = ($("set-new-rule").value || "").trim();
        if (!val) return;
        state.data.guardrails = state.data.guardrails || [];
        state.data.guardrails.push(val);
        $("set-new-rule").value = "";
        markDirty(true);
        syncSettingsInputs();
        if (state.tab === "items") renderMain();
        syncPromptOutput();
      };

      $("cmd-modal").onclick = (e) => { if (e.target === $("cmd-modal")) $("cmd-modal").classList.remove("open"); };
      $("cmd-input").oninput = (e) => renderCmdResults(e.target.value);

      // 6-Step Guided Tour
      const TOUR_STEPS = [
        {
          title: "Welcome to Floorplan Sketchpad",
          body: "Sketch room arrangements on a scaled 2D drafting board, check 30-inch walkway clearances, compare alternate layouts, and optimize with ChatGPT or Claude Desktop—100% offline.",
          tip: "Replay anytime with ? Tour or by pressing ?.",
          target: null,
          ai: false,
          settings: false
        },
        {
          title: "Interactive 2D Drafting Canvas",
          body: "Drag any furniture piece across the scaled blueprint with magnetic 0.5 ft snapping, pull its corner handle to resize, or press R to rotate 90°. Overlaps highlight automatically in coral.",
          tip: "Door swing quarter-circles also alert you if a piece blocks a doorway.",
          tab: "board",
          target: "#plan-canvas",
          ai: false,
          settings: false
        },
        {
          title: "Drop, Rotate & Lock Furniture",
          body: "Click any tactile chip to drop a new sofa, desk, dining table, bed, rug, or plant onto the room. Lock key pieces so neither accidental drags nor AI layout passes move them.",
          tip: "Use the strip just above the dock to rename, resize, or add spatial notes.",
          tab: "board",
          target: "#furniture-dock",
          ai: false,
          settings: false
        },
        {
          title: "Sketch Mode (Rough.js), Layouts & Halos",
          body: "Toggle between hand-drawn Rough.js Sketch Mode and CAD Blueprint Mode, switch or clone layouts, show 30\" walkway halos or natural window sunbeams, and export a PNG.",
          tip: "Live floor utilization and overlap status stay visible right in the toolbar.",
          tab: "board",
          target: "#canvas-controls",
          ai: false,
          settings: false
        },
        {
          title: "Ask AI to Optimize or Create Alt Layouts",
          body: "Send your exact room dimensions, door swings, and locked vs. movable pieces to ChatGPT or Claude, then click Paste AI Reply to apply new coordinates straight onto the canvas.",
          tip: "Locked items stay anchored while AI clears pinch points around them.",
          target: "#btn-ask-ai",
          ai: false,
          settings: false
        },
        {
          title: "Themes, Room Dimensions & Direct Save",
          body: "Switch between Drafting Vellum and Dark Blueprint themes, adjust your room width & depth in feet, edit spatial rules, or save floorplan-studio.js directly to disk.",
          tip: "Press Done or Esc to start drafting!",
          settings: true,
          target: "#ui-presets",
          ai: false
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
        const cw = card.offsetWidth || 360;
        const ch = card.offsetHeight || 200;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let top, left;
        if (hasSpot) {
          const pad = 12;
          const below = vh - (rect.bottom + pad);
          const above = rect.top - pad;
          top = below >= ch || below >= above ? rect.bottom + pad : rect.top - ch - pad;
          left = rect.left;
          if (top < 12 || top + ch > vh - 12) {
            left = rect.left > vw / 2 ? rect.left - cw - pad : rect.right + pad;
            top = Math.max(12, Math.min(vh - ch - 12, rect.top));
          }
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
        openSettings(!!step.settings);
        openAiModal(!!step.ai);

        const targetEl = step.target ? document.querySelector(step.target) : null;
        if (targetEl && typeof targetEl.scrollIntoView === "function") {
          targetEl.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        const rect = targetEl ? targetEl.getBoundingClientRect() : null;
        const hasSpot = !!(rect && rect.width > 0 && rect.height > 0);

        const backdrop = $("tour-backdrop");
        const spot = $("tour-spotlight");
        const card = $("tour-card");
        backdrop.classList.add("open");
        backdrop.classList.toggle("has-spot", hasSpot);

        if (hasSpot) {
          const pad = 6;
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
        openAiModal(false);
        openSettings(false);
        state.tourOpen = true;
        state.tourIdx = 0;
        renderTourStep();
      }

      function endTour(markSeen) {
        state.tourOpen = false;
        $("tour-backdrop").classList.remove("open", "has-spot");
        $("tour-spotlight").classList.remove("open");
        $("tour-card").classList.remove("open");
        openSettings(false);
        openAiModal(false);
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

      window.addEventListener("resize", () => {
        if (state.tab === "board") drawPlanCanvas();
        if (state.tourOpen) renderTourStep();
      });

      document.addEventListener("keydown", (e) => {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        const inField = /INPUT|TEXTAREA|SELECT/.test(tag);
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          endTour(false);
          openCmd();
          return;
        }
        if (state.tourOpen) {
          if (e.key === "Escape") { e.preventDefault(); endTour(true); return; }
          if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); $("tour-next").click(); return; }
          if (e.key === "ArrowLeft") { e.preventDefault(); $("tour-prev").click(); return; }
        }
        if (e.key === "/" && !inField) { e.preventDefault(); openCmd(); return; }
        if (e.key === "?" && !inField) { e.preventDefault(); startTour(); return; }
        if (e.key === "Escape") {
          $("cmd-modal").classList.remove("open");
          $("paste-modal").classList.remove("open");
          openAiModal(false);
          openSettings(false);
          return;
        }
        if (!inField && !state.aiOpen && !state.settingsOpen && state.tab === "board" && state.selectedItemId) {
          if (e.key.toLowerCase() === "r") {
            e.preventDefault();
            rotateSelectedItem();
            return;
          }
          if ((e.key === "Backspace" || e.key === "Delete") && $("btn-sel-del")) {
            e.preventDefault();
            $("btn-sel-del").click();
            return;
          }
          if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
            const layout = getActiveLayout();
            const it = layout && (layout.items || []).find((x) => x.id === state.selectedItemId);
            if (it && !it.locked) {
              e.preventDefault();
              const step = e.shiftKey ? 0.25 : 0.5;
              if (e.key === "ArrowUp") it.y -= step;
              if (e.key === "ArrowDown") it.y += step;
              if (e.key === "ArrowLeft") it.x -= step;
              if (e.key === "ArrowRight") it.x += step;
              clampItemToRoom(it);
              markDirty(true);
              drawPlanCanvas();
              updateStatusBadge();
              renderCounts();
              syncPromptOutput();
            }
          }
        }
      });

      loadInitialData();
      initTourBadge();
      renderAll();
    })();
