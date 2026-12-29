# MOTORVERSE local checks
From root with database running
```powershell
& 'C:\Program Files\Docker\Docker\resources\bin\docker.exe' compose config -q
Push-Location frontend
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
Pop-Location
Push-Location backend
.\.venv\Scripts\python -m pip check
.\.venv\Scripts\ruff check .
..\frontend\node_modules\.bin\pyright.cmd
.\.venv\Scripts\alembic upgrade head
.\.venv\Scripts\alembic check
.\.venv\Scripts\python -m pytest -q --cov=app --cov-fail-under=80
Pop-Location
```

## Planned release checks
- Unit and HTTPX integration tests cover validation, missing metrics, quote arithmetic, stale revisions, signup, login, expiry, logout, cross-owner denial, CSRF, throttles, disabled admin and redacted audit. Test DB constraints directly, rollback and migration from empty.
- Race two independent committed sessions against one slot with barrier. Expect one 201, one 409 and one active row. Repeat same key, changed payload, same driver across dealers, cancellation and retry, competition and DST boundaries.
- Vitest with Testing Library and jsdom for filters, max selection, price updates, keyboard controls and viewer failures. Playwright Chromium, Firefox and WebKit through discover → compare → configure → login → restore → book → cancel, plus admin and denied access. Check status, broken internal links and console.
- Test 320, 375, 390, 768, 1024, 1366, 1440, 1920 and 2560 CSS px. Assert document width within viewport, stable media boxes, 200% zoom, keyboard order, screen reader announcements, reduced motion, WebGL off and axe plus manual AA review.
- Production build, three cold mobile Lighthouse runs per public template, record median and worst plus interaction traces. Locust on owned loopback only, seeded DB, 60% list, 30% detail, 10% compare, 1–3s think, ramp 2 users/s then 5 min steady at 10. Increase to 50/100/250/500 only with headroom. Stop on sustained CPU/RAM >85%, errors >1% or p95 >1s for 30s. Require baseline p95 <300ms and zero unexpected errors. Record per endpoint throughput, failures, percentiles, resources, commit and environment. Repeat after fixes.
- Scan locks and images, triage findings. Rehearse restore per DEPLOYMENT. Record observed results and skipped checks in PROGRESS.

_MOTORVERSE / Foundation_

## Database isolation
Run the commands at the top with local Compose running. The test role needs CREATEDB. Pytest creates a unique mv_test_<uuid> database, upgrades, checks table creation, downgrades to base, verifies removal, upgrades again and seeds. It drops only that temporary database after sessions close. Never run downgrade against the main database. The development seed command from backend is .\.venv\Scripts\python.exe -m app.seed --development. It inserts missing fixtures in one transaction and skips existing vehicle slugs.

## Production browser checks
Start the seeded FastAPI service. In frontend with Google Chrome installed run
```powershell
$env:MOTORVERSE_API_ORIGIN="http://127.0.0.1:8000"
npm.cmd run build
npm.cmd run start -- -p 3100
```
In a second frontend terminal run npm.cmd test. Playwright uses Chrome with WebGL disabled for the responsive and accessibility pass. Screenshots remain under .cache/review at the root. Run npx.cmd --no-install lighthouse http://127.0.0.1:3100/ --chrome-flags=--headless=new --output=json --output-path=../.cache/review/mobile.json and repeat with --preset=desktop and desktop.json. Browser tests require the seeded local API.

## Discovery · 2026-12-23

The backend suite passed 57 cases with 96.89% statement coverage. Run the development seed before browser checks because the isolated database fixture separately tests enrichment. For the review build set `$env:MOTORVERSE_SITE_ORIGIN="http://127.0.0.1:3105"` alongside MOTORVERSE_API_ORIGIN before building, then start on port 3105. Set TEST_URL and use the frontend directory.

```powershell
$env:TEST_URL="http://127.0.0.1:3105"
$env:MV_BROWSER="webkit"
npm.cmd test -- discovery
$env:MV_BROWSER="firefox"
npm.cmd test -- discovery
$env:MV_BROWSER=$null
npm.cmd test
```

Playwright Firefox and WebKit binaries must be available in the configured browser cache. Chrome runs the five home tests plus six discovery tests. Each catalogue checks 320, 375, 390, 430, 768, 1024, 1366, 1440 and 1920 CSS pixels. The 320 px pass checks drawer focus restoration and axe violations. The suite also checks history, persistence, search, recommendations, failure recovery and comparison. Screenshots and Lighthouse JSON stay in .cache/review/prompt-05. These are local browser checks with emulated viewport sizes.

## Vehicle showrooms · 2026-12-23

Seed the development database, configure MOTORVERSE_API_ORIGIN and MOTORVERSE_SITE_ORIGIN for the production build as above, and start the API and UI. Run npm.cmd test from frontend for Chrome and repeat with MV_BROWSER set to firefox and webkit. Chromium uses native CDP touch injection for the homepage swipe. The other engines use synthetic touch events with the same travel and timing. The tests still assert the resulting slide and studio transition.

The browser suite includes 21 deterministic cost tests, five showroom flows and eleven existing home and discovery tests. It checks nine viewport widths, links, 404s, modal keyboard handling, diagrams, units, evidence, recovery, ownership and saved state. The local review directory .cache/review/prompt-06 contains screenshots, printable examples and Lighthouse JSON. All 40 inventory slugs were additionally compared with sitemap.xml, HTTP status and title uniqueness. Manual screen-reader and physical device checks remain outstanding.

The backend suite now expects a single query for populated pages. Empty out-of-range pages retain exact totals. Additional coverage includes wrong kind, unknown slugs, invalid input, unpublished inventory, source separation, missing evidence and the one-query showroom budget.

## Yamaha archive and studio · 2026-12-24

Run the development seed after migration, then start the frontend with MOTORVERSE_API_ORIGIN pointing at the local backend. Set TEST_URL to the web origin. From frontend, npm.cmd test -- archive.spec runs both new browser scenarios. Leave MV_BROWSER unset for Chrome and set it to firefox or webkit for each other run. Chromium screenshots go to .cache/review/prompt-07. The isolated backend test verifies import idempotence, stable release and edition counts, race eligibility, ordering and rejected selections.

## MOTORVERSE Studio · 2026-12-24

With the frontend configured to reach the backend, set TEST_URL to the web origin. Run npm.cmd test -- configurator.spec from frontend. The tests validate geometry and versioned history without a GPU, cover low data and missing graphics, and launch a separate WebGL-enabled Chrome context for actual materials, wheel meshes, camera motion, environment changes, PNG download, context loss and recovery. Firefox and WebKit skip that Chrome-only scenario. The ordinary Chromium profile deliberately disables WebGL. The archive suite now checks both R15M attribution context and an actual missing-asset case, plus two-column switching.

## Phase 12A · Recovery test

Start the Compose mail profile and serve the frontend on loopback. In the backend virtual environment set TEST_URL to the frontend origin, MV_MAILPIT=1 and PYTHONPATH to the backend directory. Run python tests/booking_browser.py from backend. This exercises booking and recovery with a disposable database and API on port 8110. Mailpit uses 1025 and 8025. Keep the inbox private. Unit tests disable SMTP.
