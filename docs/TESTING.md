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
