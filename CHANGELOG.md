# Changelog

## Phase 12A

- Added nullable, unique international phone numbers for existing account compatibility, email or phone sign-in, and email-only recovery. Added multipart transactional mail and a local Mailpit profile.
- Vehicle selection opens the detail header. Restored discovery motion, aligned the motorcycle actions and removed duplicate footer navigation.

## Phase 11F

- Featured the 2015 Yamaha YZR-M1, integrated local engineering images, tightened homepage spacing and made brand links return to the hero without clearing comparisons.

## Phase 11E ? Media alignment

- Used video frames for hero fallbacks, matched Discovery and Studio framing and aligned shared vehicle borders with supplied images.

## 2026-12-29 ? Local media integration

- Matched 105 replacement photographs by slug and scoped previous review holds to source digests. Preserved provisional local references and credited public alternatives.
- Added Charger filename support, shared discovery images, 16:9 framing, muted clip transitions and checks for playback, offscreen pause and poster fallback.
- Kept long model names beside recent-history thumbnails within the mobile viewport.

## 2026-12-24 · Vehicle imagery

- Added local image validation, a searchable review sheet and responsive previews across discovery, galleries, Yamaha collections, comparison, garage, booking and vehicle administration.
- Enabled 88 of 105 supplied files locally. The accepted sources totalled 11.01 MB and produced 7.38 MB of masters. All supplied media remains outside Git.

## 2026-12-24 · Targeted corrections

- Stabilised homepage reloads, kept intentional anchors and routed vehicle selections directly to technical specifications.
- Added matching registration and password-change rules with a live checklist. Legacy passwords remain valid at sign-in.
- Grouped model designations, kept displacement units together and excluded local vehicle-image staging from Git.

## 2026-12-24 · Reservations and administration

- Added fictional test drives and rides, login return, private history, atomic rescheduling, print and calendar export.
- Added local role provisioning, audited catalogue and availability controls, customer suspension, reservation management and database analytics.

## 2026-12-24 · Driver accounts

- Added registration, sign-in, account settings, session revocation and a private dashboard.
- Synced vehicle bookmarks and named GT and R-Sport builds through PostgreSQL. Kept guest storage separate and added opt-in import.

## 2026-12-24 · Studio

- Built MOTORVERSE Studio with original R-Sport and GT geometry, selectable lighting, material and wheel changes, demand rendering and static illustrations.
- Reused the configuration preview service for simulated concept options. Added versioned local builds, history, comparison, sharing, image capture and printable summaries.
- Added an R15M anniversary photo reference, R46 and 2005 M1 context, and two-column comparison switching.

## 2026-12-24

- Added 65 Yamaha releases and seasons, 14 edition references, three racing photographs and 14 motorcycle images. Preserved the original 40 vehicle IDs.
- Added the Yamaha archive, Rossi history, MotoGP and family pages with source links, market filters and image licences.
- Added a four-column comparison studio with shared links, private costs, CSV and print output. Kept the existing quick pair view.
- Added PostgreSQL migration and import tests plus browser coverage. See docs/KNOWN_ISSUES.md for research gaps.

## 2026-12-23

### Planning and local foundation

- Migrated the 17 planning documents from VYROX to MOTORVERSE and adopted the current tagline. Preserved the original directory.
- Established the Next.js landing page, FastAPI health checks, request tracing, local credentials, loopback PostgreSQL and CI workflow.
- Resolved Docker command discovery using the installed executable. Kept ESLint 9 for peer compatibility. Four initial tests passed. The live readiness probe returned 503 during a database outage and recovered after restart.

### Catalogue and business APIs

- Applied migration mv0001 and added 19 domain tables, 40 demonstration entries, search, comparison and simulated price previews. The second seed run inserted zero records.
- Enforced booking capacity with partial unique indexes and eligibility checks. Verified cancellation reuse and conflicting concurrent inserts. Corrected SQLAlchemy typing and migration integration issues.
- Checked bounded query counts for list and comparison. Recorded small-data query plans in [performance notes](docs/PERFORMANCE.md).
- Passed 37 tests with 96.73% backend coverage. Three records have partial sources. Full specification verification, approved media and authenticated workflows remain outstanding.

### Private version control

- Created the private SpMonish84/MOTORVERSE repository and preserved both local checkpoints. Documented the ongoing review, push and CI process.
- Extended ignore rules and reviewed current files and historical blobs for credentials and generated content. Local lint, type checks, migration consistency, tests and frontend production build passed. Starlette still warns about the TestClient dependency.

### 2026-12-23 • Cinematic homepage
- Added custom SVG branding, responsive navigation, three concept heroes and eleven credited photographs.
- Connected typed catalogue search, evidence details, featured browsing and two-machine comparison. Garage bookmarks stay in the browser. Studio and racing previews work without WebGL.
- Corrected car framing on portrait and laptop screens. Added mobile WebP sources, keyboard and touch checks, reduced motion and API retry tests.
- Confirmed the repository was already public. The application remains local. No backend schema changes.

Validation for Prompt 04 passed five Chrome tests, 37 backend tests and the frontend production build. Final local Lighthouse performance was 92 mobile and 100 desktop. Mobile total blocking time remains a follow-up.

## Discovery · 2026-12-23

Added separate catalogues, shareable filters, keyboard search, list and grid views, guided recommendations, related models and lightweight profiles. Shared garage selections, recent views and comparison state stay in the browser. Added five partial specification records and three licensed model references.

## Vehicle showrooms · 2026-12-23

Upgraded the two vehicle routes to server-validated showrooms. Added the sitemap, source-specific technical sheets, engineering diagrams, gallery controls, Performance Lab, rider measurements, parking comparison and an INR ownership calculator. Moved mobile catalogue imagery earlier in rendering. Shortened database session lifetimes for read operations.

## 2026-12-29 - Catalogue reference sheets

Added 54 local evidence groups and a 105-row catalogue audit. Detail and comparison views identify reference variants, separate qualified claims from numeric values and restore selections in the current tab. No database or media migration.

## 2026-12-30 - SMTP transport and catalogue staging

Separated development capture and authenticated SMTP configuration. Added a safe retry boundary for transactional messages, validated workbook JSON staging and stricter comparison guards. Existing accounts, live sheets and media are unchanged.

## 2026-12-30 - Account controls and loading feedback

Added password-confirmed permanent self-deletion with last-admin protection. Registration and login accept Indian national numbers after selecting India. Added delayed motion-aware route and operation feedback and bounded pending requests. Catalogue and media unchanged.

## 2026-12-30 - Reviewed catalogue supplements

Added 500 workbook-backed fields on 43 matched vehicles, with source links in technical sheets and comparison. Added Gmail submission setup instructions. No credentials, workbook files, changes to existing vehicle identities or media.

## Phase 12D verification

Preserved Gmail authentication rejection codes without logging credentials or trying another login mechanism. Clarified specification availability and estimates. Added regression coverage for Gmail and slow sign-in on mobile and desktop.

## Phase 12E | 2026-12-30

Reframed Yamaha collection banners and retained credited fallbacks. Added reversible Discovery and Studio zoom, tab indicators and image transitions with motion and data-saving preferences. Updated comparison reload coverage and documented public hosting prerequisites.

## Phase 12F | 2026-12-30

Aligned circular paint swatches and wrapped whole options. Added dependent type and model controls to both homepage comparison slots with category and selection recovery on refresh.

## Phase 12G | 2026-12-31

Replaced the default concept landing page with a catalogue showroom. Added vehicle deep links, supported photo views, zoom, fullscreen and device-local garage preferences. Existing original concept builds remain accessible separately.

## Phase 12H | 2026-12-31

Added named custom garage builds, versioned persistence with owner checks, a layered artwork editor, validated pixel uploads and a gated modular rendering path. Existing photography remains the default for all vehicles.

## Phase 12I | 2026-12-31

Added an exact six-vehicle rollout gate, explicit photo preview labels and previous/current artwork comparison. Prepared gated factory comparison, Meshopt decoding, adaptive pixel density, lit decals and shadow updates. No manufacturer models were activated.

## Phase 12I — Private Yamaha pilot

Added an opt-in local R1M preview with eight editable material groups, fairing decals, orbit controls, WebGL fallback and versioned Garage persistence. No public models activated.

## Phase 12J — Local Studio pilots

Added private Revuelto, Chiron, older-generation S1000RR and MOTORVERSE Sport Motorcycle previews, texture-preserving finish changes, side-projected livery layers and standalone Garage builds (migration mv0007).

## Phase 12K — Porsche 911 Carrera 4S

Added a local-only Carrera 4S with seven editable material groups, projected artwork, creator credit and CC BY-SA 4.0 attribution. Existing Garage storage and the GT3 RS catalogue entry are unchanged.

## Phase 13A | 2026-12-31

Hardened HTTPS origin validation, migration readiness, SQL and API log redaction, and public media isolation. Clarified simulated appointments. Added public inventory, field gap summary and recovery checklist.

## Phase 12L - Advanced 3D Workshop (2026-12-31)

Unified the local 3D viewer with Custom Build and Livery Artwork tabs. Added independent panel artwork, direct positioning, opacity, layer ordering and model-specific procedural parts. Preserved factory comparison, previous Garage configurations and the photography fallback.

## Phase 12M - Account refinement and quality audit (2026-12-31)

Consolidated builds in Garage and added a private editable profile. Fixed session bootstrap races, activity handling, Indian booking date boundaries, numeric specification serialization and build-time caching of Yamaha archive outages. The public media approval gates remain unchanged.

## Phase 13A - Production preparation (2026-12-31)

Added public-build CI checks, an expanded hash and rights inventory, environment templates, offline validation, a loopback systemd and Nginx deployment plan, resource estimates and migration, backup and rollback instructions. No public deployment or credential changes.

## Phase 13A.1 - Visual and functional audit (2027-01-01)

Corrected mobile catalogue and vehicle controls, homepage spacing, finder punctuation, account branding and Studio loading and windscreen framing. Added branded 404 recovery links and targeted layout, keyboard, account and admin regression checks.
