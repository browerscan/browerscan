# ENDGAME — One-Way Doors

Surfaces here are hard or impossible to reverse once live: public URLs, API
response shapes, stored data shapes/IDs, and the public read path. Changing any
of them can break external links, cached edge responses, or existing D1 rows.
Treat every change below as requiring a deliberate decision and, where data
already exists in production D1, a redesign rather than a destructive migration.

## Public URLs (do not rename or remove)

- Site routes: `/`, `/tools/*`, `/knowledge/*`, `/report/*`, `/simulation/*`.
- API (worker, `api.browserscan.org`):
  - `POST /api/scan/start`, `POST /api/scan/collect`
  - `GET  /api/scan/:id`, `GET /api/scan/latest`
  - `POST /api/scan/:id/pdf`
  - `POST /api/tools/ip-lookup`, `/api/tools/port-scan`, `/api/tools/leak-test`, `/api/tools/webrtc-check`, `/api/tools/turnstile-verify`
  - Under `/api/simulation`, retain `POST /recaptcha`, `POST /behavior` and `GET /behavior/history`.
  - `POST /api/ai/chat`, `GET /api/health`

Renaming or deleting any of these is a breaking change. Keep the path and change
behavior behind it instead.

## API response shape (stable contract)

- Success envelope: `{ "status": "ok", "data": <payload> }`.
- Error envelope: `{ "status": "error", "message": string }` (AI chat uses
  `{ "status": "error", "error": { code, message } }`).
- `ScanReport` (in `packages/types`) is the stored and returned report shape.
  Adding **optional** fields is safe. Removing or renaming fields, or changing a
  field's type, breaks older stored `report_blob` rows and clients — redesign,
  don't mutate.

## Stored data shape / IDs (D1 holds production data)

- `scans.id` is a Worker-generated UUID and is the public report identifier.
- `scans.report_blob` is a JSON string of `ScanReport`. Readers must tolerate
  older blobs missing newer optional fields.
- Table columns in `drizzle/schema.sql` are additive-only in practice: new
  columns must be nullable / defaulted; never drop or retype a populated column.
- `ip_hash` columns use a per-feature salt; changing a salt invalidates existing
  history lookups.

## Public read path (privacy-critical)

- Report reads are private and non-cacheable. Apply no-store and noindex to
  the report shell, scan endpoints and print responses, including errors.
  Report URLs must not be forwarded in referrers.
- `GET /api/scan/:id` remains a bearer-link read of the matching complete
  report, including IP, location and fingerprint. Possession of a link grants
  access but cannot establish ownership or authorize deletion. The tab's
  current result, a demo and a report opened from a link have separate scopes.
- Decision, 2026-12-28. Preserve `GET /api/scan/latest` on both hosts with
  its private 404 error envelope when only a network address is available.
  No trustworthy owner proof exists on this route. Shared exits cannot safely
  select a report, so neither handler performs an IP lookup, forwards a
  request or falls back to another record. Current-tab access and exact-ID
  URLs are unchanged. No migration, data removal or new credentials.
- A missing result, empty tab or failed read does not prove expiry or deletion.
  Do not promise revocation, ownership recovery or a retention deadline
  without verified controls.

## Scan storage decision (2026-12-28)

`POST /api/scan/collect` keeps its URL, envelope and original behavior: without
`save` it completes a started scan once, within ten minutes. Two additive modes
were introduced and the web client now uses only these.

- `save: false` measures and returns a report without touching D1. The report
  carries `meta.saved: false` and its ID resolves to nothing.
- `save: 'link'` stores one complete report under a new Worker-generated ID. It
  requires `expected_ip` to equal the request address, so readings from two
  networks are never mixed. It cannot replace or complete another report. The
  Worker computes the stored copy again, and the page then shows that copy.

The client calls the second mode only after a visitor confirms a share link.
Existing rows, links and `/api/scan/start` are unchanged. No migration.
Expiry and visitor-controlled deletion of saved reports are still open.

`network.leaks.webrtc` can now be `WARN` (another address on the same network)
and carries a `reason`. An unfinished check or an address whose network could not
be checked is `UNKNOWN`. Only `LEAK` costs points.
`network.risk.checked: false` marks a provider outage. Readers must treat a
missing field as the older behavior.

## DNS test decision (2026-12-28)

- `POST /api/tools/dns-test` opens a test and `GET /api/tools/dns-test/:token`
  reads it. `POST /api/internal/dns-observations` accepts signed reports from
  `services/dns-observer` only.
- The delegated zone, the 25-character test label and the two signing strings
  (`dns-test-v1`, `dns-report-v1`) are shared by the Worker and the observer.
  Change both sides together. The tests on each side hold the same vectors.
- Observations live in the memory of one Durable Object per test, for at most ten
  minutes. They are never written to storage, D1, KV or a report, and the result
  does not change the score.
- The observer is authoritative for this one zone. It never resolves other names,
  answers without an address and limits each source network.
- Without `DNS_OBSERVER_KEY` the tool answers 503 and the page says that DNS was
  not measured. Removing the key is the rollback.

## Behavior history decision (2026-12-28)

Keep the GET history route under `/api/simulation/behavior` on both hosts.
The live UI reads the result of its own explicit analysis POST into page
memory. It has no history caller. A shared IP hash cannot identify a session
owner, so both history handlers return HTTP 200 with `{"status":"ok","data":[]}`
and private, no-store and noindex headers. No D1 query, forwarding or write
is permitted on that read. Empty history does not indicate deletion.
The analysis request, session result, stored summary, and all other labs and
report paths are unchanged. No migration or cleanup is required.

## Change procedure

1. If a change touches anything above, state the decision and the migration
   impact in the PR/commit before shipping.
2. Prefer additive, backward-compatible changes. For report shape, add optional
   fields only.
3. Never run a destructive D1 migration on a populated table. Add nullable
   columns; backfill with a reversible script.
4. Verify with real browser QA on the OpenClaw lane before any production deploy.

## Scan history and signal coverage (2026-12-29)

The five most recent results and a selected comparison baseline live in the
current tab's memory. Only the latest reading can create a saved link, after
confirmation. Clearing the tab history does not revoke any saved link. Neither
the dashboard nor the comparison reads a stored report on page load.

The optional `network.risk.measured` metadata distinguishes observed flags
and scores from missing values. Older records remain readable. No changes to
IDs, public paths, database schema, routes, schedules or retention. No backfill.

## Browser diagnostics — 2026-12-29

The five /tools/system pages use browser APIs on device. /tools/headers is a
separate explicit check. GET /api/tools/request-headers returns a fixed subset
of the headers received on that request, with private, no-store caching, no
storage, and no third-party call. It cannot return authentication, cookie,
forwarded address or referrer headers. These additive pages neither change
existing URLs nor require new bindings, schema changes or migrations.

Signal coverage counts available readings in a completed report. It does
not change the rule score. The sidebar graph uses tab-local scores only.
