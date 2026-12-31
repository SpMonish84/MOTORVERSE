# MOTORVERSE • 2026-12-23

Planning completed previously. Foundation implemented locally. Copied 17 documents into the empty destination, preserved the source, initialized main and created isolated dependencies. Implemented temporary landing page, health router, settings, request tracing, CORS, database lifecycle, migrations environment and CI definition. No vehicle functionality or deployment.

## Evidence
- npm.cmd ping succeeded. Exact npm installs completed and reported zero vulnerabilities. npm.cmd run lint, typecheck and build passed. Fixed anonymous config export. Newer ESLint failed strict peer resolution, retained compatible 9.x.
- python -m venv .venv inside backend, binary pip install, pip freeze and pip check succeeded. Ruff format and check passed after documenting the global error boundary. Pyright 0 errors and warnings. Removed the newly created empty marker before alembic init migrations.
- docker compose config -q and up -d --wait succeeded. Container psql reported 17.12. Alembic upgrade head and check succeeded against the empty domain schema.
- python -m pytest -q --cov=app --cov-fail-under=80 passed 4 tests, 79 statements, 100% foundation coverage. One Starlette deprecation warning.
- npm.cmd run dev and Uvicorn served page, docs and proxied readiness with 200. Real Compose stop returned 503 for readiness and 200 for liveness. Restart restored 200. See [test commands](TESTING.md) and [versions](DECISIONS.md).

No remote CI, browser matrix, load, Lighthouse, recovery drill or release security signoff. Day 1 business migrations, demo fixtures and rights review remain. Next define initial catalog migration and test seed boundaries before homepage work, subject to next prompt.
Verified 17 active documents, all local Markdown links resolved, zero legacy name, path or tagline matches. Git ignored .env, virtual environment and node_modules.

## Prompt 03 • Database and business foundation
Foundation checkpoint 9c32230. PostgreSQL 17.12 migration mv0001 applied and matched head, Alembic check clean. 19 domain tables including series_circuits and option_conflicts. Seed counts 40 then 0 additional. Cars 20, motorcycles 20, 16 categories. Fully verified 0, partial 3, incomplete 37. Two simulated builders. See DATABASE, API and ASSETS for inventory.

37 tests passed with 96.73% app coverage (444/459 statements). Existing Starlette TestClient deprecation remains. Isolated upgrade/downgrade/upgrade, concurrent capacity race, cancellation reuse, driver overlap, eligibility rejection, default pricing, incompatibility, publication and two-query budgets passed. Ruff, Pyright, pip check and Next production build passed. All 17 OpenAPI paths returned 200 on valid smoke requests, including the two POST operations. Next proxy returned 200 for vehicles. Fixed SQLAlchemy type imports and lint findings. No dependency or frontend changes. No remote CI or load run. Next review licensed assets and catalogue evidence, then connect the frontend to public endpoints.

## Private GitHub workflow • 2026-12-23
Verified SpMonish84, created the private MOTORVERSE repository and configured HTTPS origin. Preserved 9c32230 and bf17162. Reviewed history and tracked files, expanded exclusions and documented recurring publication rules. Local validation passed with 37 tests, 96.73% coverage, clean lint and types, Alembic consistency and successful Next production build. Consult GitHub Actions for per-commit hosted results.

## Prompt 04 • 2026-12-23
Implemented eight homepage sections, responsive navigation, original branding, category art, a searchable detail dialog, live comparisons and local garage. Eleven licensed photographs, three generated hero concepts and mobile derivatives documented. Production build, TypeScript, ESLint, Ruff, Pyright, dependency consistency and Alembic checks passed. Backend 37 passed with 96.73% coverage. Five Chrome tests passed including touch, offline recovery, modal keyboard navigation and real API usage. No tagged axe violations on the default desktop homepage. Reviewed screenshots at .cache/review and fixed hero crops. Checked widths 320, 375, 390, 430, 768, 1024, 1366, 1440 and 1920. See PERFORMANCE for final lab measurements. Repository already public, no deployment. Next prioritize model-specific media rights and dedicated vehicle discovery and detail pages.

## Discovery · 2026-12-23

Both catalogues and the guided finder now use the public API. Detail pages support local history and related vehicles. The development database has eight partially sourced entries after enrichment. See SPECIFICATIONS.csv for outstanding gaps.

## Vehicle showrooms · 2026-12-23

The two detail routes now use a shared showroom system for all 40 published vehicles. Reviewed 59 distinct model and specification pairs across eight models. Added local ownership estimates, rider and parking comparisons, print output, gallery dialogs, interactive engineering sections and source-specific calculations. Backend tests passed 63 cases at 96.77% coverage. All 37 frontend tests passed on each of Chrome, WebKit and Firefox. Reviewed 22 screenshots and generated two printable examples. Median catalogue mobile LCP is under 2.5 seconds. The 50-worker p95 still exceeds the target. Next address missing evidence, review licensed assets and investigate longer-duration API workloads. No deployment.

## Yamaha archive and studio · 2026-12-24

The local catalogue now holds 105 vehicles including 65 Yamaha release and prototype records. Added filtered timelines, special edition links, two motorsport features, source-aware detail pages and four-way comparisons with local costs. See YAMAHA_COLLECTION.md for scope and exclusions.

Migration checks and 64 backend tests passed at 96.72% coverage. The existing 37 frontend tests and two new browser scenarios passed in Chrome, Firefox and WebKit. Captured and inspected 20 screens in .cache/review/prompt-07. Frontend build, lint, TypeScript, npm audit, pip check, Ruff and Pyright passed. The local mixed workload still has a 1.28 s p95 at 50 clients. Next review primary evidence, expand edition imagery and measure the API under sustained load. No public deployment.

## MOTORVERSE Studio · 2026-12-24

Released the local R-Sport and GT configurators with original geometry, priced choices, a static fallback, named garage builds and versioned links. All 105 published vehicles remain separate. Added the R15M anniversary reference, R46 and 2005 MotoGP context, and adjacent-pair comparison controls. See CONFIGURATOR.md and GRAPHICS_PERFORMANCE.md.

Backend passed 66 tests at 96.73% coverage. Chrome passed 46, Firefox and WebKit each passed 45 with the dedicated Chrome graphics scenario skipped. Lint, typecheck, build, Ruff, Pyright, Alembic and dependency checks passed. Verified live WebGL changes, context loss, recovery and the contrast correction for the pair selector. Reviewed 20 local screenshots. Next confirm exact-model redistribution rights and test on physical phones. No public deployment.

## 2026-12-24 · Prompt 09

Added member accounts, dashboard, garage search, comparison handoff and Studio build management. Alembic mv0003 adds rate counters and concept builds alongside existing users, sessions and garage items. Confirmed 105 vehicles after migration.

Backend passed 70 tests at 97.01% coverage. Ruff, Pyright, dependency checks, schema checks, lint and TypeScript passed. The Next production build exited successfully and served the tested routes. A Windows libuv assertion appeared during worker shutdown. Targeted account and configurator scenarios passed in Chrome, Firefox and WebKit after fixing the logout notification race and waiting for authenticated navigation. The GPU case runs only in Chrome. Reviewed login, overview, garage and builds with axe and local captures. Next connect verified email and password recovery. No deployment.

## 2026-12-24 · Prompt 10

Applied mv0004 and seeded five simulated labs. Confirmed the two-customer race yields 200 and 409. The raw database race also passed. Recorded 71 backend passes at 95.64% coverage, clean schema, Ruff, Pyright, lint, typecheck and Next production build. Chrome passed the isolated reservation and admin workflow including four axe checks, rescheduling and cancellation. Four local captures reviewed.

For a repeat run, serve the frontend on 127.0.0.1:3105 and set TEST_URL to http://127.0.0.1:3105. Run python -m tests.booking_browser from backend with the virtual environment active. This starts a disposable API on port 8110 and drops its isolated PostgreSQL database on exit. The booking calendar needs periodic manual extension. Next validate on physical mobile devices. No external communications or deployment.

## 2026-12-24 · Phase 11B

Reproduced browser restoration to Compare at scroll offset 4,126 on a hash-free homepage reload. No alternating redirect was observed from the top. Scoped scroll handling to homepage reloads and restored intentional targets after catalogue loading. Routed selected search results to specifications. Grouped model words and units. Updated new-password rules without migrating stored credentials. Ignored local vehicle image staging.

72 backend tests passed at 95.67% coverage. Nine Chrome scenarios passed, including disposable account and booking runs, plus four extra reload repeats. Checked model wrapping at 320, 390, 768 and 1440 px. Lint, typecheck, Ruff, Pyright, dependency and schema checks passed. Next production build exited successfully despite the existing Windows libuv worker shutdown diagnostic. Image integration remains deferred.

## Phase 11D · 2026-12-28

Two five-second slides use photographic posters pending genuine footage. Discovery and Studio share the Hellcat and an R1 display fallback pending a verified post-2021 Rossi riding photo. Six illustrated engineering topics and manual comparison slots are live in the local build. Ordinary selections stay in memory. Explicit comparison links retain their IDs.

Checked all 105 detail routes in Chrome. The 88 supplied images and four credited alternatives decoded. Thirteen records still need an accurate reference. See the private Phase 11D review folder for replacement priorities. Lint, TypeScript, production build and 12 focused Playwright cases passed, including retries after updating obsolete expectations. Playback lifecycle and failure were tested with mocked browser methods only. No deployment.

## 29 December 2026 · Final local media verification

Imported all 105 new sources and four homepage files against the existing seeded API. Removed 88 obsolete masters after checking their hashes and both current manifests. The private import and public fallback production builds succeeded. No schema, account or catalogue data changes were needed.

Chrome decoded the expected reference on each of 105 detail routes. The narrow Fireblade history row now wraps. At 360, 768 and 1440 pixels the two muted videos played, the split and Studio references matched, and observed homepage layout shift stayed below 0.002. All six engineering topics retained credited imagery.

Six focused local media tests passed across runs, including the offscreen playback retest after the visibility threshold fix. Three public-mode checks and two isolated account and booking scenarios passed. Real hardware and browsers outside desktop Chrome were not tested. Keep the supplied sources and derivatives private pending identity and rights checks.

Phase 11E aligned Discovery and Studio, retained paused video frames and fitted supplied photos to their native aspect ratios. Chrome checks passed at 390 and 1440 pixels, including pause, image dimensions and overflow. Three focused tests, lint, type checking and build passed. No catalogue regeneration.

## Phase 11F

The featured rail uses the 2015 Yamaha M1 record instead of the Ducati Panigale V4. Imported six local engineering images, reduced homepage spacing and unified brand links. Checked Chrome layouts at 390, 768 and 1440 px. Four targeted Playwright cases, lint, type checking and production build passed. No catalogue or database changes.

## Phase 12A · Account access and navigation

Applied mv0005 locally. Upgrade, downgrade and re-upgrade ran on disposable databases. Alembic found no pending changes. Existing users retain email access, sessions and roles. Recovery is email-only.

Ruff, Pyright, ESLint, TypeScript and production build passed. Backend tests passed 75 cases at 94.94% coverage. Six navigation and form checks and three isolated account, booking and recovery scenarios passed. Mailpit captured the welcome, code and change notification. At 390 and 1440 px both motorcycle actions measured 54 px high with 16 px spacing. Checked discovery motion, footer cleanup and top-of-page navigation. No media regeneration or deployment.

## 2026-12-29 - Phase 12B

[Catalogue audit](CATALOGUE_AUDIT.csv) covers 20 cars and 85 motorcycles. No fully verified records. 92 partial, 13 context only. The audit counts distinct directly documented fields across the cited sheets per slug (489 total). This includes equipment, race history and availability. Derived ratios and secondary references do not count. Missing columns use a category checklist, not an exhaustive list of every possible option. Source sets can cover distinct markets and must stay separate. See backend/app/research.json for field groups, dates and conflicts. Legacy sources remain in showroom.json, heritage.json, evidence.py and the seeded records.

An unspecified base name can have a named comparison reference. This does not establish a particular catalogue model year. Release and season are separate from MY. Studio uses the first sheet per vehicle, converts PS and mechanical bhp separately, and divides kW by tonnes only within a single mass definition. Unqualified top speed is a manufacturer figure. Qualified values remain separate. Prices in the demo catalogue do not establish MSRP.

Next work is primary archive recovery and exact-market price verification. See KNOWN_ISSUES.md. No data writes, migration, media changes or deployment.

Validation on the seeded catalogue passed Alembic upgrade/check with no schema drift, Ruff, Pyright, 76 pytest cases (95.09% coverage), ESLint, TypeScript and the production build. Chromium rendered 105 sheets across sampled mobile and desktop widths with matching first source hrefs and no horizontal overflow. All 13 focused Playwright cases passed across runs. The archive landing check required a rebuild with the API available after a transient unavailable response was prerendered. External link uptime was not tested exhaustively.

## 2026-12-30 - Phase 12C

Local delivery used Docker Mailpit on loopback port 1025 with a test sender and empty credentials. Added authenticated STARTTLS and implicit TLS validation, redacted errors, bounded transport retry and registered-address recovery. External delivery remains blocked on private provider configuration and a controlled mailbox. Verify welcome and reset separately using the README steps.

The read-only workbook export validator listed 108 evidence references across 105 IDs. A dry run using an existing Utopia field succeeded. No workbook content published. See SPEC_IMPORT.md. Comparison guards suppress unsupported rankings.

Ruff, Pyright, ESLint, TypeScript, production build, Alembic checks and 100 backend tests passed with 93.66% coverage. Four Chromium scenarios passed for Mailpit recovery, booking, search-to-detail and comparison persistence. All 105 vehicle routes rendered with specification headings, expected first source links and no horizontal overflow at sampled widths. No media edits, migration or deployment.

## 2026-12-30 - Phase 12D

Reproduced rejection of Indian national input while the equivalent +91 form passed. Added an explicit India selector and E.164 normalization. Account Settings supports transactional deletion, reauthentication, credential reuse after erasure and last-administrator protection. See SECURITY.md for retention. Added delayed route and local pending UI, timeout handling and recovery after failed submission.

Ruff, Pyright, ESLint, TypeScript, Alembic checks and production build passed. Backend passed 102 tests with 93.60% coverage, including rollback injection against the request engine, legacy login, OTP limits, unit and identity validation. Four browser scenarios passed covering booking, Mailpit welcome/OTP/change, international login, failed loading state, deletion, search and comparison persistence. All 105 routes rendered in Chromium. No migration or deployment.

Regenerated only the private identity template (108 references for 105 IDs). All catalogue slugs match the gap audit, with 92 partial and 13 context-only records. Origin and production years remain missing in all 105 checklist rows. No workbook dry run or import was possible. External mailbox receipt also remains open. See KNOWN_ISSUES.md for required inputs.

## 2026-12-30 - Workbook and Gmail follow-up

Matched 105 unique workbook slugs to the database and screened 3,523 evidence records. The structured dry run passed 58 groups across 43 vehicles. Applied 500 previously missing facts with manufacturer references. The audit now counts 989 distinct fields across the same 92 partial and 13 context-only records. No pre-existing field, vehicle ID, model year or variant changed. No external research repeated. See SPEC_IMPORT.md for scope and portability.

Private SMTP configuration points to Gmail on 587 with STARTTLS. Transport encryption succeeded but authentication did not. No registration, OTP or password-change delivery was confirmed externally. Recheck the full sender address and App Password privately before retesting.

Ruff, Pyright, frontend lint and types, production build and 102 backend tests passed with 93.67% coverage. Chromium rendered all 105 routes and verified price evidence on detail and comparison pages. A visibility test exposed HTTP 200 on invalid routes during streaming. Moving loading feedback to client navigation restored 404 responses. All seven showroom and archive cases passed across runs.

## Phase 12D verification

Verified STARTTLS and Gmail authentication on port 587 using private settings. An isolated registration received the personalized MOTORVERSE welcome, six-digit recovery code and password-change notice at its registered address. Read-only inbox checks matched each message ID. The emailed code completed the reset. Removed the temporary database.

104 backend tests and five browser tests passed, including phone login, reset safeguards, account deletion and slow login recovery. Checked 105 detail routes and sample comparison prices. Lint, types, migration check and production build passed.

## Phase 12E | 2026-12-30

Reviewed 15 Yamaha and motorsport banners. Checked 105 detail routes for rendering, overflow and a matching evidence link per record. Inspected public, unavailable and 404 states plus five account and six admin views. Sampled 320, 390, 768, 1024, 1440 and 1920 CSS pixels in Chrome. Protected flows used a disposable database and Mailpit. Production-mode cookie attributes and CORS passed a local check.

104 backend tests passed with 93.59% coverage. 28 focused browser cases passed including reruns after correcting an obsolete reload expectation. Ruff, Pyright, migration drift, ESLint, TypeScript and production build passed. Next step is the [hosting checklist](DEPLOYMENT_READINESS.md).

## Phase 12F | 2026-12-30

Verified circular colour controls and intact words on representative car and bike detail pages and both Studio models at 320, 390, 768 and 1440 pixels. Six focused browser cases passed, including all category combinations, duplicate prevention, sorting, empty-slot restoration and comparison history. ESLint, TypeScript and production build passed.

## Phase 12G | 2026-12-31

Studio now opens the selected catalogue slug. All 105 local model selections loaded their mapped source images. Four Studio and legacy concept tests plus two homepage regression cases passed, including garage recovery, colour views, low data, fallback and responsive checks at 320, 390, 768 and 1440 px. ESLint, TypeScript and the production build passed.

In one local production Chrome sample with reduced motion and WebGL disabled, the first image decoded at 560 ms (1440 px) and 476 ms (390 px) from navigation start. Image transfers were 17,910 and 10,296 bytes, script transfers 282,882 and 280,531 bytes and model requests zero. These measurements include local server caching. Hosted performance and model rendering require separate validation.

## Phase 12H | 2026-12-31

Verified 105 Studio selections using private local references. Six focused browser scenarios passed, including deep links, legacy fallback, graphics failure, booking and a disposable garage account reopened in another browser context. Checked mobile and desktop layouts, invalid PNG rejection, permission gating, undo/redo, reset, duplicate, update and deletion. The backend suite passed 105 tests at 93.45% coverage. Migration mv0006, Alembic drift check, Ruff, Pyright, ESLint, TypeScript and production build passed.

One local Chrome production sample measured 609 ms to decode the default photo at 1440 px and 685 ms at 390 px. Image transfer was 17,910 and 10,296 bytes respectively. No model requests were issued. These are browser measurements on loopback with reduced motion and WebGL disabled. No licensed hardware rendering benchmark is available. Next step is asset review per STUDIO_ASSETS.md.

## Phase 12I | 2026-12-31

Restricted the model registry to six exact slugs with a Porsche GT3 RS and 2025 Japan R1M pilot. All 105 local photo mappings loaded. Artwork comparison, undo, redo, reset, garage reopening in two browser contexts, legacy fallback and bookings passed. Seven focused browser scenarios and 106 backend tests passed (93.48% coverage). Ruff, Pyright, Alembic drift, ESLint, TypeScript and production build passed.

Local Chrome photo decode from navigation at 1440 and 390 px took 3691 and 560 ms during startup and concurrent tests, then 634 and 479 ms on a warm server. The image transfers were 17910 and 10296 bytes with zero model requests. Reduced motion was enabled and WebGL disabled. No real 3D GPU or load benchmark is available. Next step is the licensed pilot pair described in STUDIO_ASSETS.md.

## Yamaha local pilot

Integrated the private 14.59 MiB R1M with Studio and versioned Garage builds. Chrome on Intel UHD reached the first large indexed draw in 1.25–1.46 s from selection on localhost during development. Instrumented WebGL buffer uploads totalled 15,190,776 bytes across distinct buffers. This excludes textures, render targets and driver allocations.

## Phase 12J

Added four opt-in local Studio models and independent Garage identities for the older BMW prototype and MOTORVERSE concept. Kept the 105 catalogue records, Yamaha pilot and production approval registry separate. See STUDIO_ASSETS.md for setup and limitations.

## Phase 12K

Registered the Carrera 4S as a standalone local car. Chrome verified paint, rims, calipers, glazing, projected stripe, camera, factory comparison and Garage create/reopen/edit/duplicate/delete at desktop and mobile widths. All six local pilots appeared in the registry.

## Phase 13A | 2026-12-31

49 distinct focused backend tests passed across the initial run and corrected fixture rerun. Five public frontend scenarios and one disposable booking workflow passed. Ruff, Pyright, ESLint, TypeScript and a clean public production build passed. A local PostgreSQL 17 backup restored 105 ID/slug pairs before migration to mv0007. Gmail accepted STARTTLS and authentication without a send. See [release checklist](DEPLOYMENT_READINESS.md). No deployment.

## Phase 12L - Advanced 3D Workshop (2026-12-31)

Validated Carrera 4S and YZF-R1M pilots first, then the remaining four. Inspected both profiles with MOTORVERSE and 46 in Chrome on all six. Adjusted artwork around the Yamaha winglets, BMW badge and concept frame. Two focused Playwright tests passed including Garage round trips and blocked WebGL on Yamaha. Three focused backend tests passed. Checked direct placement, tab state and document width at 320, 390, 768 and 1440 CSS pixels. See STUDIO_ASSETS.md for the local capability matrix. Public asset clearance and deployment remain separate.

## Phase 12M - Account refinement and quality audit (2026-12-31)

Migrated local development to mv0008. Alembic check reported no drift and IDs were unchanged for vehicles, users, bookings, workshop builds and sessions. The disposable suite passed 112 tests at 93.23% coverage. A subsequent focused run passed 23 tests. Ruff, Pyright, ESLint, TypeScript and the clean production build passed. Five Playwright scenarios passed, followed by both updated account and booking scenarios including fresh-context session restoration. See FINAL_AUDIT.md and ROUTE_AUDIT.csv for the public route results.

The old client forced a whole-page reload after a fixed interval. It now checks activity and revalidates with the server. Guest bootstrap binds the CSRF challenge to any stale cookie and never clears a newer authenticated cookie. The server still enforces the 30-minute idle and 12-hour absolute deadlines. These were verified failure paths in the implementation. A specific historical user logout could not be traced to one event. Production remains on hold.

Both private pilot scenarios passed across all six models, including custom builds and Garage reopening. The first Carrera run exceeded a fixed delay during software rendering. The test now waits for the GLB transfer and loading UI before camera interaction.

## Phase 13A - Production preparation (2026-12-31)

Restarted both local loopback APIs. Confirmed guest profile HTTP 401 on 8000, 8001 and through 3105, the six local pilots on 8001 and 3105, 105 unique slugs and Alembic mv0008 with no drift. Nine focused health, session, transport and Studio tests passed with one existing deprecation warning. No live email sent. The clean production Chrome sample confirmed partial evidence on two vehicles and a simulated test ride. See the [runbook](../infrastructure/production/README.md).

All 296 manifest hashes matched. A clean public tree passed. Unlisted and altered files failed. Offline API validation accepted synthetic settings and rejected seven unsafe variants. Nginx 1.30.9 passed nginx -t offline with a disposable certificate. No systemd start, provider provisioning, production TLS/database, new restore drill or deployment was attempted.

## Phase 13A.1 - Visual and functional audit (2027-01-01)

Passed 23 focused backend tests, Ruff, Pyright, ESLint and TypeScript. Playwright runs passed for 15 discovery, home and navigation scenarios, five isolated account, booking, recovery and Garage scenarios, five public build checks including all 105 Studio selections, and two private pilot scenarios covering six models. These groups overlap. Updated account and booking screenshot assertions passed on subsequent isolated runs. The local clean build used public media fallbacks. See FINAL_AUDIT.md for route coverage, visual findings and limitations.
