(window.__AGENT_SLATES__ ||= {})["status-tracker"] = {
  "schemaVersion": "1.0",
  "project": {
    "name": "Shipyard",
    "subtitle": "One-click preview deployments & webhook workflows for solo devs",
    "ownerName": "Alex",
    "ticketPrefix": "SHIP",
    "workspaceRoot": "/Users/alex/code/shipyard",
    "updatedAt": "2026-12-01T09:30:00Z",
    "updatedBy": "claude",
    "currentHeadVersion": "0.9.4",
    "liveProdVersion": "0.9.2",
    "liveStagingVersion": "0.9.4",
    "ui": {
      "title": "Shipyard",
      "badgeText": "SY",
      "browserTabTitle": "Shipyard — Status Tracker",
      "headerColor": "#111827",
      "headerAccent": "#4f46e5",
      "faviconColor": "#4f46e5",
      "headerTitleSize": "lg"
    }
  },
  "overview": {
    "headline": "Staging is running v0.9.4 with zero-downtime preview routing; two founder decisions block the v0.9.4 production launch.",
    "summary": "Over the last week, Claude, Codex, and Antigravity completed the Stripe usage-metering webhook handler, tightened SSRF checks on custom preview URLs, and shipped the dark-mode onboarding flow. Production remains stable on v0.9.2 while two P0/P1 items wait on Alex's confirmation before promoting v0.9.4.",
    "highlights": [
      "Preview container cold-start dropped from 4.2s to 1.1s after switching shipyard-worker to warm snapshot pools.",
      "REV-02 pre-launch audit surfaced 1 P0 SSRF edge case (already patched in HEAD) and 2 billing/domain decisions waiting on Alex.",
      "All 3 workspace repos have clean working trees; 46/46 API integration tests and 18/18 Playwright E2E specs pass on v0.9.4.",
      "Stripe test-mode webhook replay passed across 250 simulated concurrent deploy events."
    ],
    "environments": [
      {
        "name": "Production",
        "url": "https://app.shipyard.dev",
        "awsAccount": "prod-us-east-1 · Fly.io + Neon",
        "version": "0.9.2",
        "status": "healthy",
        "notes": "Serving 142 active workspaces; p95 API latency 44ms, zero 5xx in last 72h."
      },
      {
        "name": "Staging",
        "url": "https://staging.shipyard.dev",
        "awsAccount": "stg-us-east-1 · Fly.io + Neon",
        "version": "0.9.4",
        "status": "healthy",
        "notes": "Running release candidate v0.9.4 with new Stripe metering & warm container pools."
      },
      {
        "name": "Local Workspace",
        "url": "",
        "awsAccount": "Docker Compose + local Postgres 16",
        "version": "0.9.4",
        "status": "unreleased",
        "notes": "Ahead of production by 2 minor tags (0.9.3, 0.9.4); ready to cut prod release once SHIP-001 & SHIP-002 are decided."
      }
    ],
    "repositories": [
      {
        "name": "shipyard-web",
        "branch": "main",
        "tag": "0.9.4",
        "headCommit": "a8f31c2",
        "deployedVersion": "0.9.2",
        "status": "clean",
        "summary": "Next.js 15 dashboard, onboarding wizard, and live deploy log streamer. Includes unreleased 0.9.4 billing UI."
      },
      {
        "name": "shipyard-api",
        "branch": "main",
        "tag": "0.9.4",
        "headCommit": "4d91e07",
        "deployedVersion": "0.9.2",
        "status": "clean",
        "summary": "Fastify REST & SSE control plane, GitHub App OAuth, Stripe webhooks, and custom-domain verifier."
      },
      {
        "name": "shipyard-worker",
        "branch": "main",
        "tag": "0.9.4",
        "headCommit": "c17b84a",
        "deployedVersion": "0.9.4",
        "status": "clean",
        "summary": "Sandboxed Firecracker/Docker build runner and warm snapshot pool manager (deployed early to staging/canary)."
      }
    ]
  },
  "plans": [
    {
      "id": "PLAN-01",
      "title": "Public Beta v1.0 Launch Readiness",
      "status": "active",
      "priority": "P0",
      "owner": "coordinator",
      "target": "v1.0.0",
      "progress": 68,
      "repos": ["shipyard-web", "shipyard-api", "shipyard-worker"],
      "goal": "Promote v0.9.4 safely to production, close all P0/P1 pre-launch audit findings, and enable self-serve Pro billing.",
      "notes": "Blocked on two product/pricing choices from Alex (SHIP-001, SHIP-002) before flipping Stripe live keys.",
      "links": ["docs/launch-checklist.md"],
      "milestones": [
        { "title": "Harden preview-URL proxy against private-IP SSRF redirects", "status": "done" },
        { "title": "Wire Stripe metered usage webhooks + idempotency ledger", "status": "done" },
        { "title": "Confirm free-tier sleep policy & custom-domain DNS grace window", "status": "in-progress" },
        { "title": "Cut v0.9.4 production deploy & verify live smoke suite", "status": "pending" }
      ],
      "ticketIds": ["SHIP-001", "SHIP-002", "SHIP-003", "SHIP-004", "SHIP-005", "SHIP-012"]
    },
    {
      "id": "PLAN-02",
      "title": "Instant Preview DX & Log Streaming Polish",
      "status": "active",
      "priority": "P1",
      "owner": "claude",
      "target": "v0.9.5",
      "progress": 40,
      "repos": ["shipyard-web", "shipyard-worker"],
      "goal": "Make first-time GitHub repo import feel magical (< 15s from paste to live preview URL with crisp ANSI build logs).",
      "notes": "Keep SSE reconnect backoff under 1.5s so mobile Safari tabs recover gracefully.",
      "links": ["shipyard-web/src/app/onboarding/page.tsx"],
      "milestones": [
        { "title": "Warm snapshot pool in shipyard-worker", "status": "done" },
        { "title": "Stream structured build stages with elapsed timers", "status": "in-progress" },
        { "title": "Add one-click 'Copy curl + preview URL' share card", "status": "pending" }
      ],
      "ticketIds": ["SHIP-006", "SHIP-007", "SHIP-008", "SHIP-009"]
    },
    {
      "id": "PLAN-03",
      "title": "Team Workspaces & Slack Deploy Alerts",
      "status": "proposed",
      "priority": "P2",
      "owner": "unassigned",
      "target": "v1.1.0",
      "progress": 15,
      "repos": ["shipyard-api", "shipyard-web"],
      "goal": "Allow 2–5 person indie teams to share a workspace and receive Slack/Discord webhook summaries on failed builds.",
      "notes": "Wait until solo v1.0 launch stabilizes before starting multi-seat RBAC migrations.",
      "links": ["docs/rfcs/004-team-workspaces.md"],
      "milestones": [
        { "title": "Finalize RFC-004 seat billing & invite token schema", "status": "in-progress" },
        { "title": "Implement workspace_members table + RLS policies", "status": "pending" },
        { "title": "Ship Slack & Discord webhook formatter", "status": "pending" }
      ],
      "ticketIds": ["SHIP-010", "SHIP-011"]
    }
  ],
  "tickets": [
    {
      "id": "SHIP-001",
      "title": "Confirm free-tier preview auto-sleep timeout (15 min vs 60 min)",
      "status": "needs-human",
      "priority": "P0",
      "type": "Feature",
      "repo": "shipyard-worker",
      "agent": "claude",
      "planId": "PLAN-01",
      "legacyId": "",
      "dueDate": "",
      "tags": ["pricing", "infra", "launch"],
      "context": "REV-02 cost modeling showed keeping idle free-tier containers warm for 60 minutes increases monthly Fly compute cost by ~3.4x compared to 15 minutes with instant 1.1s wake-on-request.",
      "nextStep": "Alex: pick 15 min (recommended, ~1.1s cold wake) or 60 min, then update IDLE_SLEEP_MS default in worker config.",
      "doneWhen": "Default idle timeout constant is locked in shipyard-worker/src/config.ts and documented in pricing FAQ.",
      "links": ["shipyard-worker/src/config.ts", "shipyard-worker/src/pool/reaper.ts"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-12-01T08:15:00Z", "author": "claude", "text": "With warm snapshots live in v0.9.4, waking a slept preview takes ~1.1s. Recommend 15 min for Free and 24h for Pro." }
      ],
      "agentNotes": "Do not hardcode in SQL migration; read from env with safe fallback."
    },
    {
      "id": "SHIP-002",
      "title": "Approve Stripe Pro plan price ID & 7-day grace period copy",
      "status": "needs-human",
      "priority": "P1",
      "type": "Verify",
      "repo": "shipyard-api",
      "agent": "codex",
      "planId": "PLAN-01",
      "legacyId": "",
      "dueDate": "",
      "tags": ["billing", "stripe", "copy"],
      "context": "Staging uses test price_1TestProMonthly ($19/mo). Before flipping production env vars, we need confirmation on live price ID and whether past-due workspaces keep previews alive for 7 days.",
      "nextStep": "Alex: confirm $19/mo live Stripe price ID in 1Password vault and approve 7-day past-due grace banner text.",
      "doneWhen": "Live price ID reference is verified in deploy runbook and billing banner copy is signed off.",
      "links": ["shipyard-api/src/billing/stripe.ts", "shipyard-web/src/components/GraceBanner.tsx"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-11-30T19:40:00Z", "author": "codex", "text": "Webhook signature + idempotency tests pass in staging. Only live price ID & copy sign-off remain." }
      ],
      "agentNotes": "Never commit live Stripe keys or webhook secrets into repo or status-tracker.js."
    },
    {
      "id": "SHIP-003",
      "title": "Add DNS CNAME retry backoff for apex custom domains",
      "status": "in-progress",
      "priority": "P1",
      "type": "Bug",
      "repo": "shipyard-api",
      "agent": "codex",
      "planId": "PLAN-01",
      "legacyId": "",
      "dueDate": "",
      "tags": ["domains", "tls"],
      "context": "Cloudflare proxied CNAMEs sometimes propagate TXT verification records asynchronously, causing initial TLS cert provisioning to fail once and stay stuck in 'pending'.",
      "nextStep": "Implement exponential backoff (30s, 2m, 10m, 30m) in domainVerifier.ts and surface next retry timestamp in UI.",
      "doneWhen": "Unit tests cover transient NXDOMAIN -> valid TXT transition and UI renders 'Retrying in Xm' pill.",
      "links": ["shipyard-api/src/domains/verifier.ts", "shipyard-api/test/domains.test.ts"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-12-01T07:50:00Z", "author": "codex", "text": "Backoff scheduler drafted; writing mock DNS resolver tests next." }
      ],
      "agentNotes": "Respect max 6 retries before marking domain verification failed with actionable DNS hint."
    },
    {
      "id": "SHIP-004",
      "title": "Promote v0.9.4 to Production after SHIP-001 & SHIP-002",
      "status": "waiting",
      "priority": "P0",
      "type": "Chore",
      "repo": "shipyard-api",
      "agent": "unassigned",
      "planId": "PLAN-01",
      "legacyId": "",
      "dueDate": "2026-12-03",
      "tags": ["release", "deploy"],
      "context": "All v0.9.4 features and security fixes are merged and verified on staging. Waiting on founder sign-off of SHIP-001 and SHIP-002.",
      "nextStep": "Run pre-flight DB migration check, deploy shipyard-api + shipyard-web to prod, verify /healthz & smoke deploy.",
      "doneWhen": "Production serves v0.9.4, smoke preview build completes < 15s, and changelog entry is marked prod.",
      "links": ["docs/deploy-runbook.md"],
      "blockedBy": ["SHIP-001", "SHIP-002"],
      "comments": [],
      "agentNotes": "Run `pnpm db:migrate --dry-run` against prod read replica before applying."
    },
    {
      "id": "SHIP-005",
      "title": "Verify SSRF redirect guard blocks IPv6-mapped loopback addresses",
      "status": "in-review",
      "priority": "P0",
      "type": "Security",
      "repo": "shipyard-api",
      "agent": "antigravity",
      "planId": "PLAN-01",
      "legacyId": "",
      "dueDate": "",
      "tags": ["security", "ssrf", "audit"],
      "context": "REV-02 flagged that HTTP 302 redirects from user webhook targets could resolve to `::ffff:127.0.0.1` or `fe80::/10`. Patch landed on HEAD; awaiting final security verification.",
      "nextStep": "Review redirect-hook PR diff and run IPv4 + IPv6 loopback/link-local regression suite.",
      "doneWhen": "All 14 SSRF bypass test vectors return 403 BlockedTargetError in CI.",
      "links": ["shipyard-api/src/net/safeFetch.ts", "shipyard-api/test/ssrf.test.ts"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-12-01T09:05:00Z", "author": "antigravity", "text": "Patched dns.lookup hook to validate resolved family=4 and family=6 addresses before socket connect." }
      ],
      "agentNotes": "Must disable automatic fetch redirects and re-validate every hop manually."
    },
    {
      "id": "SHIP-006",
      "title": "Stream structured build stages with live elapsed timers",
      "status": "in-progress",
      "priority": "P1",
      "type": "Feature",
      "repo": "shipyard-web",
      "agent": "claude",
      "planId": "PLAN-02",
      "legacyId": "",
      "dueDate": "",
      "tags": ["ux", "logs", "sse"],
      "context": "Raw Docker output overwhelms vibecoders. Grouping logs into Install / Build / Boot stages with collapsible lines makes failures obvious in 2 seconds.",
      "nextStep": "Finish ANSI-to-HTML safe sanitizer and wire stage timer badges in BuildLogViewer.tsx.",
      "doneWhen": "Playwright test confirms stage collapse, error auto-expand, and zero raw HTML injection on ANSI payloads.",
      "links": ["shipyard-web/src/components/BuildLogViewer.tsx"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-12-01T08:40:00Z", "author": "claude", "text": "Stage grouping state machine works; polishing mobile horizontal scroll." }
      ],
      "agentNotes": "Always escape log text before applying ANSI color spans (see INV-02)."
    },
    {
      "id": "SHIP-007",
      "title": "Add GitHub PR comment bot with preview screenshot thumbnail",
      "status": "todo",
      "priority": "P1",
      "type": "Feature",
      "repo": "shipyard-worker",
      "agent": "unassigned",
      "planId": "PLAN-02",
      "legacyId": "",
      "dueDate": "",
      "tags": ["github", "preview", "dx"],
      "context": "Developers love seeing an instant visual thumbnail of their deployed preview right inside the GitHub PR comment.",
      "nextStep": "Capture 1280x800 PNG via headless Chromium after /healthz turns 200, upload to signed R2 bucket, and patch PR comment.",
      "doneWhen": "PR comment updates idempotently on new pushes without spamming duplicate comments.",
      "links": ["shipyard-worker/src/hooks/githubComment.ts"],
      "blockedBy": [],
      "comments": [],
      "agentNotes": "Cap screenshot timeout at 4s so slow client hydration never delays deploy completion."
    },
    {
      "id": "SHIP-008",
      "title": "Fix SSE log stream reconnect flicker on iOS Safari backgrounding",
      "status": "in-review",
      "priority": "P2",
      "type": "Bug",
      "repo": "shipyard-web",
      "agent": "antigravity",
      "planId": "PLAN-02",
      "legacyId": "",
      "dueDate": "",
      "tags": ["mobile", "sse", "logs"],
      "context": "Returning to Safari after locking screen caused EventSource to replay from line 0 and duplicate log lines.",
      "nextStep": "Verify Last-Event-ID deduplication in useBuildStream.ts across simulated visibilitychange events.",
      "doneWhen": "No duplicate log lines appear after 3 suspend/resume cycles in Safari WebKit test.",
      "links": ["shipyard-web/src/hooks/useBuildStream.ts"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-11-30T22:10:00Z", "author": "antigravity", "text": "Added monotonic lineSeq check on client EventSource handler." }
      ],
      "agentNotes": ""
    },
    {
      "id": "SHIP-009",
      "title": "Add one-click 'Copy preview URL + curl' share card on deploy complete",
      "status": "todo",
      "priority": "P2",
      "type": "Improvement",
      "repo": "shipyard-web",
      "agent": "unassigned",
      "planId": "PLAN-02",
      "legacyId": "",
      "dueDate": "",
      "tags": ["ux", "sharing"],
      "context": "After a deploy finishes, users currently have to highlight and copy the preview URL manually.",
      "nextStep": "Add compact share strip with Copy URL, Open Preview, and Copy Webhook Curl buttons.",
      "doneWhen": "Buttons copy cleanly with accessible toast feedback and keyboard shortcut support.",
      "links": ["shipyard-web/src/components/DeployCompleteCard.tsx"],
      "blockedBy": [],
      "comments": [],
      "agentNotes": ""
    },
    {
      "id": "SHIP-010",
      "title": "Add per-workspace daily deploy quota guardrails",
      "status": "todo",
      "priority": "P1",
      "type": "Security",
      "repo": "shipyard-api",
      "agent": "unassigned",
      "planId": "PLAN-03",
      "legacyId": "",
      "dueDate": "",
      "tags": ["rate-limit", "abuse"],
      "context": "REV-02 noted that an accidental infinite GitHub push loop could trigger hundreds of concurrent container builds on free workspaces.",
      "nextStep": "Enforce sliding-window Redis/Upstash quota (Free: 20 builds/day, Pro: 250/day) with clear 429 error payload.",
      "doneWhen": "Integration test verifies 429 Retry-After header and dashboard displays remaining daily builds.",
      "links": ["shipyard-api/src/middleware/quota.ts"],
      "blockedBy": [],
      "comments": [],
      "agentNotes": "Return structured JSON error with upgrade CTA link."
    },
    {
      "id": "SHIP-011",
      "title": "Design Slack & Discord deploy webhook payload templates",
      "status": "backlog",
      "priority": "P3",
      "type": "Feature",
      "repo": "shipyard-api",
      "agent": "unassigned",
      "planId": "PLAN-03",
      "legacyId": "",
      "dueDate": "",
      "tags": ["notifications", "rfc-004"],
      "context": "Part of v1.1 Team Workspaces so small teams get clean pass/fail alerts with commit author and preview link.",
      "nextStep": "Draft Block Kit JSON schema and verify webhook signing with HMAC-SHA256.",
      "doneWhen": "Payload snapshots tested for Slack Block Kit and Discord Embed formats.",
      "links": ["docs/rfcs/004-team-workspaces.md"],
      "blockedBy": [],
      "comments": [],
      "agentNotes": ""
    },
    {
      "id": "SHIP-012",
      "title": "Switch shipyard-worker to warm Firecracker snapshot pools",
      "status": "done",
      "priority": "P0",
      "type": "Improvement",
      "repo": "shipyard-worker",
      "agent": "claude",
      "planId": "PLAN-01",
      "legacyId": "SY-44",
      "dueDate": "",
      "tags": ["performance", "infra"],
      "context": "Cold container boots were taking 4.2s, hurting the instant-preview feel.",
      "nextStep": "Monitor staging p95 wake time for 48 hours.",
      "doneWhen": "Cold wake p95 < 1.5s across 100 consecutive preview requests.",
      "links": ["shipyard-worker/src/pool/snapshot.ts"],
      "blockedBy": [],
      "comments": [
        { "at": "2026-11-29T18:20:00Z", "author": "claude", "text": "Measured 1.08s p95 wake time across 150 requests on staging v0.9.4." }
      ],
      "agentNotes": ""
    }
  ],
  "reviews": [
    {
      "id": "REV-02",
      "title": "Pre-Launch Zero-Base Security, Billing & DX Audit",
      "date": "2026-11-30",
      "version": "0.9.4",
      "kind": "comprehensive",
      "status": "current",
      "author": "antigravity",
      "scope": ["shipyard-web", "shipyard-api", "shipyard-worker"],
      "verdict": "B+ Launch Ready (once 2 product decisions and DNS/quota tickets close)",
      "summary": "Independent zero-base audit across all 3 Shipyard repos on v0.9.4. Warm snapshot pools and Stripe webhook idempotency are solid; uncovered 1 P0 SSRF redirect vector (patched on HEAD, in review), 1 domain CNAME retry gap, and 1 missing daily build quota guardrail.",
      "counts": { "total": 9, "p0": 2, "p1": 4, "p2": 3, "resolved": 4, "open": 5 },
      "keyThemes": [
        "Outbound webhook & preview proxy fetches must validate resolved IP addresses on every redirect hop (SHIP-005).",
        "Free-tier container economics hinge on 15-minute auto-sleep with 1.1s warm wake (SHIP-001) + daily build quotas (SHIP-010).",
        "Onboarding DX is strong, though structured build stages and share cards will cut time-to-aha for vibecoders."
      ],
      "reportPaths": [".ai-artifacts/2026-11-30-prelaunch-audit.html"],
      "ticketIds": ["SHIP-001", "SHIP-003", "SHIP-005", "SHIP-010", "SHIP-012"],
      "suggestionIds": ["SUG-01", "SUG-02"],
      "supersedes": "REV-01",
      "notes": "Re-run clean check after v1.0.0 production cutover."
    },
    {
      "id": "REV-01",
      "title": "Initial Auth & Stripe Webhook Reliability Review",
      "date": "2026-11-18",
      "version": "0.9.1",
      "kind": "security",
      "status": "superseded",
      "author": "claude",
      "scope": ["shipyard-api"],
      "verdict": "Remediated in v0.9.2–v0.9.4",
      "summary": "Early audit of GitHub App OAuth state cookies and Stripe webhook signature checks. All 5 findings were resolved by adding strict CSRF state binding and an idempotency_keys table.",
      "counts": { "total": 5, "p0": 1, "p1": 2, "p2": 2, "resolved": 5, "open": 0 },
      "keyThemes": [
        "OAuth callback state now verified with HMAC-signed HttpOnly cookie.",
        "Stripe events deduplicated via stripe_events(id) unique constraint."
      ],
      "reportPaths": [],
      "ticketIds": ["SHIP-002"],
      "suggestionIds": [],
      "supersedes": "",
      "notes": "Superseded by REV-02."
    }
  ],
  "changelog": [
    {
      "version": "0.9.4",
      "date": "2026-12-01",
      "status": "unreleased",
      "category": "security",
      "title": "SSRF IPv6 redirect guard + Stripe metered webhooks",
      "repos": ["shipyard-api", "shipyard-web", "shipyard-worker"],
      "summary": "Release candidate deployed to Staging. Hardens outbound proxy fetch, adds Stripe usage metering UI, and activates warm snapshot pools.",
      "highlights": [
        "Blocked IPv4/IPv6 loopback & link-local redirect hops in safeFetch.ts (SHIP-005).",
        "Reduced container cold-wake p95 from 4.2s to 1.08s using warm Firecracker snapshots (SHIP-012).",
        "Added 7-day past-due grace banner and invoice portal link in shipyard-web."
      ],
      "commits": { "shipyard-api": "4d91e07", "shipyard-web": "a8f31c2", "shipyard-worker": "c17b84a" }
    },
    {
      "version": "0.9.3",
      "date": "2026-11-27",
      "status": "staging",
      "category": "ui",
      "title": "Dark-mode onboarding wizard & keyboard command bar",
      "repos": ["shipyard-web"],
      "summary": "Redesigned repo-import wizard for faster first preview and added Cmd+K project switcher.",
      "highlights": [
        "2-step GitHub App connect + instant branch preview flow.",
        "Keyboard navigation across recent previews and deploy logs."
      ],
      "commits": { "shipyard-web": "9e210b4" }
    },
    {
      "version": "0.9.2",
      "date": "2026-11-22",
      "status": "prod",
      "category": "release",
      "title": "Idempotent Stripe webhooks & OAuth CSRF hardening",
      "repos": ["shipyard-api", "shipyard-web"],
      "summary": "Current live production release addressing all REV-01 security and billing reliability items.",
      "highlights": [
        "Added stripe_events deduplication table and retry-safe webhook handler.",
        "Enforced HMAC-signed OAuth state cookies on GitHub App login."
      ],
      "commits": { "shipyard-api": "7b03d19", "shipyard-web": "51c92a1" }
    },
    {
      "version": "0.9.0",
      "date": "2026-11-12",
      "status": "prod",
      "category": "release",
      "title": "Closed Alpha: Automated branch preview URLs",
      "repos": ["shipyard-api", "shipyard-web", "shipyard-worker"],
      "summary": "Initial multi-repo launch for 50 alpha developers.",
      "highlights": [
        "Wildcard *.shipyard.app TLS routing.",
        "Live SSE build log tailing."
      ],
      "commits": { "shipyard-api": "1182fa0", "shipyard-web": "3c401e8", "shipyard-worker": "8804bc2" }
    }
  ],
  "suggestions": [
    {
      "id": "SUG-01",
      "title": "Add 'Import from template' gallery (Next.js, Astro, FastAPI) for zero-repo onboarding",
      "category": "Activation / DX",
      "effort": "M",
      "impact": "High",
      "repos": ["shipyard-web", "shipyard-api"],
      "suggestedBy": "claude",
      "rationale": "New vibecoders landing from Product Hunt often want to test a live deploy in 10 seconds before connecting their private GitHub account.",
      "nextStep": "Create 3 minimal starter templates and wire a 1-click 'Fork & Preview' button on the empty dashboard."
    },
    {
      "id": "SUG-02",
      "title": "Auto-detect missing .env keys from Next.js build failures and suggest paste prompt",
      "category": "Error UX",
      "effort": "S",
      "impact": "High",
      "repos": ["shipyard-worker", "shipyard-web"],
      "suggestedBy": "antigravity",
      "rationale": "62% of failed alpha builds were caused by missing environment variables like DATABASE_URL or NEXT_PUBLIC_* keys.",
      "nextStep": "Parse build stderr for common missing-env patterns and render an inline 'Add missing env var' drawer."
    },
    {
      "id": "SUG-03",
      "title": "Add nightly Neon branching cleanup cron for stale closed-PR databases",
      "category": "Cost / Infra",
      "effort": "S",
      "impact": "Medium",
      "repos": ["shipyard-worker"],
      "suggestedBy": "codex",
      "rationale": "Orphaned preview branches accumulate after force-deleted PRs and quietly inflate Neon storage usage.",
      "nextStep": "Add a daily sweep comparing active PRs via GitHub API against preview_envs where updated_at < 7d."
    },
    {
      "id": "SUG-04",
      "title": "Publish public status badge SVG endpoint per preview environment",
      "category": "Community",
      "effort": "S",
      "impact": "Low",
      "repos": ["shipyard-api"],
      "suggestedBy": "claude",
      "rationale": "Gives indie devs an embeddable 'Deployed with Shipyard' badge for READMEs, driving organic referrals.",
      "nextStep": "Serve cached SVG from GET /v1/badge/:projectSlug.svg with 60s CDN cache."
    }
  ],
  "agentNotes": [
    {
      "id": "NOTE-01",
      "date": "2026-12-01",
      "author": "antigravity",
      "category": "hazard",
      "pinned": true,
      "repos": ["shipyard-api"],
      "title": "Never enable redirect: 'follow' on safeFetch for user-supplied URLs",
      "body": "Node's built-in fetch follows 302 redirects before custom DNS hooks run on the second host. Always use redirect: 'manual' and re-run validateTargetUrl() on every Location hop."
    },
    {
      "id": "NOTE-02",
      "date": "2026-11-30",
      "author": "codex",
      "category": "handoff",
      "pinned": true,
      "repos": ["shipyard-worker", "shipyard-api"],
      "title": "Staging worker is already on v0.9.4 while prod API stays on v0.9.2",
      "body": "Do not change the worker-to-API heartbeat JSON schema in a backwards-incompatible way before v0.9.4 API promotes to production."
    },
    {
      "id": "NOTE-03",
      "date": "2026-11-28",
      "author": "claude",
      "category": "decision",
      "pinned": false,
      "repos": ["shipyard-web"],
      "title": "Keep UI client-side zero-SDK for SSE build logs",
      "body": "Native EventSource with Last-Event-ID + 40-line useBuildStream hook avoids 120KB WebSocket client bundles and works cleanly behind corporate proxies."
    },
    {
      "id": "NOTE-04",
      "date": "2026-11-20",
      "author": "claude",
      "category": "migration",
      "pinned": false,
      "repos": ["shipyard-worker"],
      "title": "Migrated remaining Linear tasks (SY-44) into colocated tracker",
      "body": "Linear workspace is now archived read-only; all active tickets use SHIP-NNN IDs in status-tracker.js."
    }
  ],
  "invariants": [
    {
      "id": "INV-01",
      "area": "Security / Network",
      "rule": "All user-supplied preview & webhook outbound HTTP calls must pass safeFetch with private/loopback/link-local CIDR blocking on every hop.",
      "why": "Prevents SSRF attacks against internal cloud metadata endpoints (169.254.169.254) and Fly private 6PN networks."
    },
    {
      "id": "INV-02",
      "area": "Frontend / XSS",
      "rule": "Escape all build log strings before ANSI color formatting; never pass raw container stdout into dangerouslySetInnerHTML.",
      "why": "Untrusted npm install scripts or repo build outputs can emit crafted escape sequences or HTML payloads."
    },
    {
      "id": "INV-03",
      "area": "Billing / Webhooks",
      "rule": "Every Stripe webhook handler must insert event.id into stripe_events inside the same DB transaction before mutating entitlements.",
      "why": "Guarantees idempotency under Stripe at-least-once retries and concurrent webhook deliveries."
    },
    {
      "id": "INV-04",
      "area": "Database / Migrations",
      "rule": "Keep schema migrations backwards-compatible across N and N-1 releases (add nullable columns first, backfill, drop only in next release).",
      "why": "Staging/canary workers run ahead of production API during rolling deploys."
    }
  ]
};
window.STATUS_TRACKER_DATA = window.__AGENT_SLATES__["status-tracker"];
