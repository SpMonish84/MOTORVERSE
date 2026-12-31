# MOTORVERSE · Release readiness audit

24 December 2026 · Snapshot `ddf2d73` · Local production preview

**Decision — ready for a supervised portfolio demonstration. Hold public launch for the P1 corrections and production checks below.** No critical failure reproduced. This review did not certify a deployed environment. No application changes or deployment.

| P0 critical | P1 major | P2 improvement | P3 optional | Total |
|---:|---:|---:|---:|---:|
| 0 | 5 | 10 | 3 | 18 |

## Coverage and evidence

Playwright with Chrome captured 38 states at 1440×900 and 390×844. Open the ignored local `.cache/review/phase-11a/index.html` for side-by-side navigation and the per-vehicle inventory. Screenshot names below resolve under both `desktop/` and `mobile/` with extension `.png`. Account and admin data came from disposable PostgreSQL fixtures. No credentials, private records or captures are included here.

### Frontend inventory

17 App Router page files expose 27 distinct page patterns after expanding the two catch-all dashboards. Two additional overview aliases render the same screens. Vehicle variants, filters, query strings, error states, metadata and framework resources are excluded from 27. All 27 rendered with representative inputs.

| Area | Routes | Evidence and limits |
|---|---|---|
| Home (1) | `/` | home, navigation. Desktop search and mobile menu, editorial panels, two-machine comparison |
| Discovery (6) | `/cars`, `/motorcycles`, `/cars/[slug]`, `/motorcycles/[slug]`, `/discover`, `/compare` | cars, bikes, car, bike, archive, finder, compare. Missing imagery and evidence vary by record |
| Heritage (4) | `/brands/yamaha`, `/brands/yamaha/[family]`, `/motorsport/yamaha-motogp`, `/motorsport/legends/valentino-rossi` | yamaha, r15, editions, motogp, rossi. Family allowlist includes r-series, r15, r1, r3, r25, r6, r7, r9, r125, m1, racing and special-editions |
| Studio (2) | `/configurator`, `/configurator/[slug]` | studio, gt, sport. Only gt and r-sport render interactive models. Other known slugs show unavailable |
| Access and scheduling (3) | `/login`, `/register`, `/book/[slug]` | login, register, book, ride. Guests can browse dates. Confirmation requires login |
| Member (6) | `/account`, `/account/garage`, `/account/builds`, `/account/settings`, `/account/bookings`, `/account/bookings/[id]` | account, garage, builds, settings, history, reservation. Alias `/account/overview` |
| Operator (6) | `/admin`, `/admin/vehicles`, `/admin/bookings`, `/admin/users`, `/admin/slots`, `/admin/activity` | admin, vehicles, bookings, users, slots, activity. Alias `/admin/overview`. Users shows the empty state after promoting the fixture member |
| Additional states | Invalid slug, ineligible booking, role denial, API outage, unavailable configurator | missing, ineligible, denied, failure, unavailable |

### Vehicle and asset reconciliation

Read all 105 public, non-archived vehicle rows, the showroom serializer, card fallback logic, media mapping, attribution records and Yamaha registers. Classification uses the default catalogue card per slug. The source records support a model or generation match. Independent photographic identification of exact year, colour and market trim was outside this audit.

| Measure | Observed |
|---|---|
| Published | 20 cars, 85 motorcycles, including 65 Yamaha archive entries |
| Primary card assets | 17 model/generation photo references (15 Yamaha plus BMW S 1000 RR and Ferrari 296 GTB), 26 generic photographs, 8 generated category illustrations, one Porsche render, 53 blank archive cards. Total 105 |
| Reuse | Eight generic photographs appear on 23 vehicles, 15 uses beyond the first. Three generated images cover another eight vehicles. Combined 11 shared assets on 31 cards. No primary model photo reused across unrelated slugs |
| Detail galleries | 18 slugs have a mapped asset including the render. 87 lack a dedicated gallery. All mapped primary files resolved. No broken image elements observed in the rendered sample |
| Specifications | 0 fully verified, 50 partial with nonempty showroom evidence, 55 incomplete with no sheet. 48 have standard structured metrics. Two R25 records add ABS through archive metrics only |
| Prices | 2 simulated USD, 0 verified current market prices, 103 without base prices. Three separate historical launch references are not current quotes |
| Configuration and booking | 2 catalogue flags for each, on Porsche 911 GT3 RS and Ducati Panigale V4. Two original Studio concepts, zero exact catalogue 3D models. Two vehicles with future slots |
| Yamaha | 65/65 generation register slugs present, 56 manufacturer and 9 secondary identity sources. 14 official model-edition entries, 14 recorded in archive data, 0 missing by count. All 14 register rows flag exact images pending. One R15M anniversary reference has a market caveat. 50 of 65 generation rows have no mapped photo |
| Known research gaps | [Collection notes](YAMAHA_COLLECTION.md) identify earlier R6 refreshes, R46 details, R7 race variants, R1 annual and US limited models, M1 seasons and regional replicas including Kenny Roberts, Speed Block, Petronas and Fiat. A global missing count cannot be established from this finite register |

[Asset notes](ASSETS.md) distinguish category photography, generated art and the Porsche render. [Yamaha credits](YAMAHA_ASSETS.csv) contain 18 assets, including editorial racing coverage. The extra R15 V2 image, R125 family cover and Donington editorial photo do not add three card matches. The relational vehicle media table is empty. The site resolves static files independently. Credit records were checked locally without external rights revalidation.

## Findings

Paths are relative to `frontend/src` unless prefixed by backend or docs. Effort is engineering time for one person. Research, permissions and supplier lead times vary. The first ten rows are the recommended correction order. A dash indicates source or measurement evidence.

| ID | Severity | Page and source | Reproduction and observation | Recommended correction | Effort | Capture |
|---|---|---|---|---|---|---|
| A01 | P1 | Catalogue and details · features/discovery/Shared.tsx, features/showroom/media.ts | Browse motorcycles and open Panigale V4. The editorial card leads to a large empty MV panel even on a bookable bike. 88 records lack a model photo | Prioritise licensed photos for bookable and high-traffic records. Use compact honest fallbacks and keep render labels | 1–2 days plus acquisition | bikes, bike |
| A02 | P1 | Showroom and compare · backend/app/services/showroom.py, features/showroom/Specifications.tsx | Compare four archive variants. Empty cells dominate some comparisons. All 105 records fall short of full verification and 55 have no sheet | Fill high-value fields by market and year. Show coverage before selection and retain explicit unknowns | 2–5 days for first batch | compare, archive |
| A03 | P1 | Unknown vehicle · app/(discovery)/layout.tsx, styles/globals.css | Open `/cars/not-a-real-car`. Framework white 404 interrupts the dark layout. Desktop axe reports 15 contrast failures, including black navigation on dark chrome at 1.08:1 | Provide a themed not-found page and explicit inherited text colours. Add catalogue recovery and retest both sizes | 3–5 h | missing |
| A04 | P1 | Mobile detail actions · features/showroom/Experience.tsx and showroom.css | Open the 911 at 320 or 390 px. The sticky strip squeezes Share to 22 or 28 px wide, splits words and wraps the booking label to three lines at 320 | Keep key actions on one row, move secondary actions into an accessible menu and preserve full labels | 4–8 h | car, bike |
| A05 | P1 | Login and registration · stores/preferences.ts, features/account/Account.tsx | Simulate session bootstrap failure on login. The page requests a reload but the submit action remains enabled without usable session setup. Registration shares this guard | Separate successful bootstrap from completed loading. Offer retry and gate submission on readiness | 3–5 h | — |
| A06 | P2 | Booking · backend/app/appointments.py, features/appointments/Booking.tsx | Seed once and inspect the last date. Availability ends after 14 days and the empty state offers no recovery. A long-running demo will exhaust its calendar | Add an operator reminder or scheduled idempotent extension and a useful empty-state link | 4–8 h | book, ride |
| A07 | P2 | Account and booking errors · features/appointments/Booking.tsx | Open an ineligible booking or a denied admin page. Only a line of text appears under the bar. The booking error branch also maps transport failures to the same unavailable message | Distinguish temporary failures from ineligibility, provide retry or a return link and a page heading | 3–5 h | ineligible, denied |
| A08 | P2 | Home · services/catalog.ts and features/home/Experience.tsx | Load home and inspect API requests. It fetches three inventory pages plus featured data and secondary requests before any search. Nine API entries in the desktop sample | Defer the full inventory to intent, reuse catalogue queries and request only visible editorial cards initially | 1–2 days | home |
| A09 | P2 | Public discovery metadata · app/sitemap.ts, app/layout.tsx | Request sitemap.xml. Its 109 URLs cover four static paths and 105 machines, omitting public heritage, racing, comparison and Studio pages. 24 of 35 desktop samples shared the root title, including private screens | Add canonical public pages, unique titles and deliberate indexing controls for private screens | 4–8 h | yamaha, rossi |
| A10 | P2 | Studio handoff · app/(discovery)/configurator/[slug]/page.tsx, features/showroom/Experience.tsx | Visit `/configurator/porsche-911-gt3-rs`. A configurable API record has no usable exact model. Detail links correctly say concept, but the fallback leaves most of the screen blank | Separate option-preview and model availability capabilities. Explain the supported concept alternative and link back | 4–8 h | unavailable, gt |
| A11 | P2 | Access and member navigation · features/account/Account.tsx, features/appointments/Booking.tsx | Compare account, history and confirmation. The account tab strip disappears during booking management. Duplicate bar markup provides different destinations | Share the account shell and keep bookings active through history and detail | 4–6 h | account, history, reservation |
| A12 | P2 | Admin scheduling · features/appointments/Admin.tsx and appointments.css | At 390 px the expanded navigation, filters and creation controls precede the actual schedule. The initial viewport shows no slots | Default the narrow sidebar to collapsed and group filters and creation under labelled disclosures | 4–6 h | slots, bookings |
| A13 | P2 | Catalogue media API · backend/app/models/catalog.py and features/discovery/Shared.tsx | Request the Porsche media list and compare the detail page. The API returns an empty array while the static gallery displays a render. Three source IDs are repeated across card and gallery mappings | Maintain one rights-aware manifest for UI and API and validate it against file existence | 1–2 days | car |
| A14 | P2 | Technical media and client weight · docs/PERFORMANCE.md, features/showroom/Heritage.tsx | Compare route resource totals with the 250 KiB initial target. Home loaded 254 KiB and cars 280 KiB in the observed window. Five original files exceed 350 KiB including the 1,090 KiB anniversary JPEG. These are screening signals, not proof of initial-budget failure | Separate critical and deferred chunks in a cold trace. Check selected image derivatives before compressing originals | 4–8 h | home, cars, editions |
| A15 | P2 | Admin metrics · backend/app/api/v1/admin.py, features/appointments/Admin.tsx | Inspect the date chart query. It returns ten populated appointment dates in descending order. Quiet days disappear and the chart does not show when demand was created | Label the time basis, supply an ordered fixed interval with zero days and separate creation trends | 4–8 h | admin |
| A16 | P3 | Unavailable gallery · features/showroom/InteractiveMedia.tsx, showroom.css | On Panigale V4 axe flags the decorative MV initials at 1.84:1. The separate unavailable caption remains legible | Mark decorative initials as such or increase contrast if meaningful | 1 h | bike |
| A17 | P3 | Mobile menu · features/home/Experience.tsx | Open the home menu. Cars and Car catalogue, plus Motorcycles and Bike catalogue, appear together with little indication of panel versus page behaviour | Differentiate preview and full catalogue labels | 1–2 h | navigation |
| A18 | P3 | Project documentation · docs/KNOWN_ISSUES.md | Compare early claims of no admin or booking routes and three mapped machines against current routes and mappings | Date historical notes and mark superseded limitations clearly | 1 h | — |

## Functional and technical evidence

- Passed guest registration and login return, authenticated booking, operator confirmation, activity history, rescheduling and cancellation in the existing isolated booking browser scenario. A separate disposable capture session saved a vehicle, changed GT paint, stored and restored a named build with the same option code, logged out, verified member denial and signed in after explicit CLI promotion.
- Passed Porsche filtering (three results), power sorting, keyboard search for 911 GT3 (one result), recommendation questionnaire and four-column comparison. Both Studio scenes rendered. GT WebGL and the simulated 72,060 USD paint update were checked directly.
- 91 unique public link paths extracted from rendered pages resolved locally. Home hash targets and sampled showroom, Yamaha, Rossi, Studio, finder and comparison anchors existed. No dead public destination or inert button was established in this sample. The catalogue recovered after an injected 503 and retry. The two deliberate 404 cases produced the expected console and response errors. No unexpected uncaught error, hydration warning or failed image was recorded in the 70 instrumented renders.
- Checked 320, 390, 768, 1366 and 1920 px on home, cars, Ducati, Yamaha, finder, GT, login, registration and Porsche booking. No document-level overflow or centre-point obstruction in the sampled header and form controls. Local text wrapping still occurred. Other routes had dual-size capture only. First Tab reached the home skip link. Escape returned focus to Search and Open menu. Axe WCAG A/AA subset covered 35 desktop states and six mobile repeats. Findings A03 and A16 require manual review. Keyboard and screen-reader coverage is incomplete.
- The hero imagery and display type have a clear hierarchy. Dark panels and red actions remain consistent across both concepts and account pages. The missing-page palette, repetitive artwork and long administrative forms are the largest visual discontinuities. Mobile full documents reached 12,188 px for the R15 V4 detail. Internal scroll areas are not expanded by full-page screenshots.
- Across 166 resource timing entries for API paths, median was 26 ms, nearest-rank p95 49 ms and maximum 85 ms. Local samples mix caching and test interception, exclude server-render fetches and do not establish service capacity. SQL statement sampling counted one each for catalogue page, featured, vehicle showroom and Yamaha archive, two for Ducati availability. No per-card query fan-out appeared there. Availability returned about 86 KB uncompressed. The session bootstrap retrieves the private garage and re-prices stored builds, so profile large collections separately.
- GT and R-Sport loaded about 522 KiB each in JS resource entries including the viewer. A single GT JS heap observation was 39 MiB. A short normal-motion home sample recorded 35 frame intervals over 584 ms, longest about 17 ms. Existing [graphics measurements](GRAPHICS_PERFORMANCE.md) show roughly 60 FPS on the local integrated GPU. Neither a leak test nor physical-device performance was established. No new stress run.
- Reviewed same-origin proxy configuration, session ownership, CSRF, cookie environment selection, server role checks and audit writes. Anonymous account and admin API reads returned 401. Prior [validated build](https://github.com/SpMonish84/MOTORVERSE/actions/runs/51516258231) covered backend permission and transaction regressions. Production HTTPS, exact origins, proxy trust, retention, recovery and backup restoration remain unverified launch gates. Email verification and password recovery are pending. No real messaging, dealer integration, verified current prices, manufacturer 3D assets or engine recordings were established. Planned contracts in [API](API.md) are distinct from the live inventory below.

## Live backend inventory

FastAPI OpenAPI on the audited revision exposed 59 operations across 57 paths, 33 GET and 26 POST. Prefix all entries with `/api/v1`. Standard schema and documentation endpoints are excluded. Inventory does not imply every mutation was exercised.

| Method | Path |
|---|---|
| GET | `/auth/csrf` |
| GET | `/account` |
| POST | `/auth/login` |
| POST | `/auth/register` |
| POST | `/auth/logout-all` |
| POST | `/auth/logout` |
| POST | `/account/profile` |
| POST | `/account/password` |
| POST | `/account/import` |
| POST | `/account/garage/{vid}` |
| POST | `/account/garage/{vid}/remove` |
| POST | `/account/builds` |
| POST | `/account/builds/{bid}/rename` |
| POST | `/account/builds/{bid}/delete` |
| GET | `/admin/overview` |
| GET | `/admin/locations` |
| GET | `/admin/vehicles` |
| POST | `/admin/vehicles/{key}` |
| GET | `/admin/bookings` |
| POST | `/admin/bookings/{key}` |
| GET, POST | `/admin/slots` |
| POST | `/admin/slots/{key}` |
| POST | `/admin/locations/{key}` |
| GET | `/admin/users` |
| POST | `/admin/users/{key}` |
| GET | `/admin/activity` |
| GET | `/availability/{slug}` |
| POST, GET | `/bookings` |
| GET | `/bookings/{key}` |
| GET | `/bookings/{key}/calendar` |
| POST | `/bookings/{key}/cancel` |
| POST | `/bookings/{key}/move` |
| GET | `/health` |
| GET | `/health/ready` |
| GET | `/showrooms/{kind}/{slug}` |
| GET | `/brands` |
| GET | `/brands/{slug}` |
| GET | `/categories` |
| GET | `/search` |
| GET | `/vehicles` |
| GET | `/vehicles/featured` |
| GET | `/vehicles/{slug}` |
| GET | `/vehicles/{slug}/specifications` |
| GET | `/vehicles/{slug}/media` |
| GET | `/vehicles/{slug}/options` |
| GET | `/heritage/{brand}` |
| POST | `/compare/studio` |
| POST | `/compare` |
| GET | `/configurations/concepts/{slug}` |
| POST | `/configurations/preview` |
| GET | `/dealerships` |
| GET | `/motorsport/series` |
| GET | `/motorsport/circuits` |
| GET | `/discovery/facets` |
| POST | `/discovery/recommend` |
| GET | `/vehicles/{slug}/similar` |
| POST | `/discovery/selection` |

## Phase 12M - Account refinement and quality audit (2026-12-31)

[Route inventory](ROUTE_AUDIT.csv) records 357 guest HTTP checks against a local production frontend, including 105 detail routes, 105 booking entry points, 111 Studio routes, 12 Yamaha family routes, the protected account redirects, admin shells and a deliberate 404. A booking shell is not proof of eligibility. The owner-specific booking ID route was exercised in the disposable browser fixture. Search, engineering and the finder are embedded experiences. Guest API probes returned 401 for profile and admin overview, 404 for the local Yamaha GLB and zero public registry entries.

The Chrome sweep covered all 105 detail pages split between 390 and 1440 CSS pixels plus public entry pages, image decoding, overflow, console errors, search, empty results and invalid routes. The initial 148 visits revealed cached error content on three archive routes. Reading request filters before fetching archive data corrected it. After an API-offline build, the 15 archive and motorsport pages passed at both widths. The route sweep was a smoke check, not exhaustive interaction testing. The projection tests and prior visual evidence are recorded in STUDIO_ASSETS.md.

The database and API checks covered ownership, validation, concurrent slot competition, overlapping reservations, calendar export and cancelled bookings. Browser scenarios covered the car lifecycle, promotion and admin confirmation, a bike reservation, print handler invocation, settings at 320px, profile upload, removal, cancellation, refresh and logout across tabs. Local Gmail STARTTLS and three external inbox receipts were confirmed using the authorized test account and isolated records. No real dealership appointments were created.

## Phase 13A.1 - Visual and functional audit (2027-01-01)

The 357 entries in ROUTE_AUDIT.csv returned the expected HTTP status or redirect, including the deliberate 404. The public build check covered 193 rendered internal link targets and 24 image paths. Chrome visited 356 HTML paths, including all 105 detail pages, with widths divided across workers. The sitemap was checked as XML. A separate local Chrome pass verified all 105 catalogue image URLs against the private manifest, successful decoding and proportional frames. Of 105 direct booking URLs, only two advertised demo booking availability. The other 103 returned the expected ineligible API 404 and displayed the unavailable state. Private models were absent in the public registry and the private Yamaha URL returned 404.

| Before | Change and observed result |
| --- | --- |
| On narrow screens, vehicle actions split words and hid specifications and costs. | Controls wrap as units. Car and motorcycle checks verified label dimensions at seven widths and navigation to specifications clear of the sticky controls. |
| Mobile catalogue artwork cropped the car and bike and ran underneath the actions. | The complete 2:1 image now sits below the controls. The narrow homepage hero also uses less empty space. |
| Finder questions ended in a question mark followed by a full stop. Account branding had a gap. The default 404 was a white dead end. | Corrected punctuation and wordmark spacing. A branded 404 offers keyboard-accessible links to Home, Cars and Motorcycles. |
| The Studio footer moved as the workshop replaced the loading state. | Reserved viewport height. A 1366px Chrome trace went from about 0.15 cumulative layout shift to below 0.001. This is a local observation, not a field percentile. |
| The windscreen view clipped front bodywork and front tyres. | Adjusted fit margins separately for car and bike geometry. Inspected six windscreen views at desktop and mobile sizes. |
| Booking capacity test assumed a single dealer after calendar initialization. | Scoped the fixture to the seeded Demo Studio in Pune. The original failing order passed. No reservation or dealer data was changed. |

Inspected screenshots and ran responsive probes on 18 representative public pages at 320, 390, 768, 1024, 1366, 1440 and 1920 CSS pixels. Desktop Axe scans used WCAG 2 A, AA, 2.1 A and AA rules. Checked authentication, account and operator screens with synthetic records. Normal motion playback advanced both local films and paused them outside the hero. Checked hover, reduced motion, keyboard focus, touch search, comparison, booking lifecycle, recovery, Garage and private WebGL builds. Left and right MOTORVERSE and 46 samples were inspected on all six models. No reproducible floating mount or reversed lettering appeared in the sampled combinations.

Scope limits include native devices, screen readers, animation frame rates on physical GPUs, all possible customization permutations, third-party link availability and exhaustive interaction with every repeated control. These checks do not certify accessibility or independent vehicle facts. Hosted staging and media permissions remain outstanding.
