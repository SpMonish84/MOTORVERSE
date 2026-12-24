# Measurement and caching
```mermaid
flowchart LR
 Browser --> Proxy --> Hashed[Immutable assets 1 year]
 Proxy --> SSR[Dynamic nonce HTML no shared cache]
 SSR --> Public[Public catalog data 60s]
 Public --> API --> DB[(Postgres)]
 Browser --> Private[Session, slots, quotes no-store] --> API
 Admin -->|invalidate tags on commit| Public
```
Use versioned media paths and server-only invalidation, TTL bounds stale reads. Recheck price and availability transactionally. Select-in load collections, count SQL per page, start pool 5 + 5 overflow per instance within server limits. Set 3s DB statement and 10s proxy budgets. Monitor saturation, 5xx and p95.

Initial budgets 250 KiB compressed route JS excluding deferred viewer, hero <=350 KiB responsive AVIF/WebP with fixed aspect, preload only critical poster and display font. Lazy gallery and dynamic viewer on demand. One GLB resident, target <=5 MiB, <=150k triangles, <=100 draws, 2K texture cap. Test Meshopt and KTX2 with decoder cost, cull hidden meshes, lower LOD and DPR 1–1.5 under pressure. Dispose GPU resources on exit. Pause hidden tabs. Fall back on context loss or data saver.

Target 60 FPS where capable, Lighthouse performance >=90, accessibility/SEO >=95, best practices >=95 proposed. LCP <=2.5s, INP <=200ms, CLS <=0.1 at p75 where field samples exist. Separate lab proxies. API p95 <300ms under documented baseline. See TESTING.

_MOTORVERSE / Foundation_

## 2026-12-23 local snapshot
PostgreSQL 17.12, 40 vehicles. Single EXPLAIN ANALYZE runs on the development database measured 0.261 ms execution for the ordered public 12-item join (catalog_public, category composite key, brand PK, sort) and 0.022 ms for the slug lookup (uq_vehicles_slug). These exclude HTTP and planning. The planner estimated one public row versus 40 actual. Retest with fresh statistics and realistic volume. Tests counted two SQL statements for a 40-item list and two for comparison, with no per-row fetches. Local HTTPX measured 6003 uncompressed body bytes for the default page and 4451 for the featured pair comparison. Full text contains search and exact counts may become expensive. No load or scalability claim.

## 2026-12-23 production homepage lab
Lighthouse 13.9.1 against local Next production on port 3100 with FastAPI available. One final run per profile. These are local lab snapshots, not p75 field data. The mobile hero uses a 34,098-byte WebP instead of 90,584 bytes. The first mobile LCP was 2.64s before mobile variants. CPU and throttling vary across runs.

| Profile | Performance | Accessibility | Best practices | SEO | LCP | CLS | Transfer | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile | 92 | 100 | 100 | 100 | 1.53s | 0.00134 | 829183 bytes | 336ms |
| Desktop | 100 | 100 | 100 | 100 | 0.54s | 0.00081 | 1153757 bytes | 0ms |

Lighthouse still identifies main-thread time, image sizing and unused JavaScript. Defer additional client logic before scaling the catalogue. No INP or continuous FPS measurement.

## Discovery · 2026-12-23

Local loopback Uvicorn and PostgreSQL 17.12 with 40 vehicles. Each synchronized HTTPX worker issued eight requests without pauses. Equal shares covered recommended cars, bikes, Ducati search and car facets. Timings include HTTP round trips. Session samples at 50 ms exclude the observer.

| Workers | Requests | Seconds | Requests/s | Median ms | p95 ms | Errors | Peak DB sessions |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 8 | 0.35 | 22.6 | 29.5 | 80.3 | 0 | 2 |
| 10 | 80 | 1.39 | 57.4 | 161.4 | 231.7 | 0 | 10 |
| 25 | 200 | 3.94 | 50.8 | 479.1 | 614.4 | 0 | 10 |
| 50 | 400 | 7.42 | 53.9 | 918.2 | 1367.2 | 0 | 10 |

Throughput levelled off near 50–57 requests/s. Investigate connection wait and application CPU before changing pool sizes. CPU was not sampled during the ramp. A separate eight-request sequential car check took 0.457 seconds. The API process used 0.016 CPU seconds and ended at 126.6 MiB working set. This sample excludes database resources. EXPLAIN ANALYZE on a joined public car power sort took 0.315 ms planning and 0.257 ms execution. This small sample cannot predict deployment capacity.

### Lighthouse on local production port 3105

One navigation per profile with Chrome and Lighthouse. The homepage was measured before the catalogue-only image change. Discovery pages use MOTORVERSE_SITE_ORIGIN for absolute canonical URLs. The first pass used relative URLs and scored 92 for SEO. A conditional mobile preload and dedicated mobile WebP sources addressed initial car and motorcycle LCP of 3.04 and 2.81 seconds. The preload checks local preferences and Save-Data before requesting an image. Both mobile catalogue pages exceeded the 2.5 second target despite improved LCP. The earlier fetch increased total mobile transfer by about 37–39 kB. Investigate rendering before hydration and reuse of card images next. These lab results do not establish field INP or WCAG conformance.

| Page | Performance | Accessibility | Best practices | SEO | LCP s | CLS | Bytes | TBT ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| cars-desktop | 100 | 100 | 100 | 100 | 0.639 | 0.00606 | 743933 | 0 |
| cars-mobile | 95 | 100 | 100 | 100 | 2.604 | 0.00505 | 723244 | 161 |
| discover-desktop | 100 | 100 | 100 | 100 | 0.575 | 0.00244 | 426252 | 0 |
| discover-mobile | 96 | 100 | 100 | 100 | 2.304 | 0.00162 | 407665 | 189 |
| home-desktop | 100 | 100 | 100 | 100 | 0.536 | 0.00084 | 1183559 | 4 |
| home-mobile | 95 | 100 | 100 | 100 | 1.518 | 0.00134 | 840492 | 239 |
| motorcycles-desktop | 100 | 100 | 100 | 100 | 0.634 | 0.00621 | 668096 | 1 |
| motorcycles-mobile | 95 | 100 | 100 | 100 | 2.696 | 0.0053 | 659469 | 138 |

## Vehicle showrooms · 2026-12-23

### Backend measurements

Local Uvicorn, one worker, PostgreSQL 17.12 and 40 vehicles. One shared HTTPX client with keep-alive. Each worker made 16 serial calls with no think time after a synchronized start. Each level warmed up with max(24, 2 × workers) calls. Equal shares of recommended cars, bikes, Ducati search, car facets, Porsche detail, BMW similar, weekend recommendations and Porsche filtering. All 1,376 measured requests in each pass returned success. Timings include the HTTP round trip. The earlier Prompt 05 run had a different request mix so compare these matched runs directly.

| Workers | Requests | Duration s before / after | Requests/s before / after | Median ms before / after | p95 ms before / after |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 16 | 0.27 / 0.19 | 58.42 / 85.43 | 17.77 / 11.73 | 19.16 / 13.91 |
| 10 | 160 | 1.18 / 0.95 | 135.93 / 169.06 | 69.47 / 55.77 | 102.10 / 81.45 |
| 25 | 400 | 3.02 / 2.53 | 132.47 / 158.37 | 181.44 / 134.06 | 292.96 / 309.38 |
| 50 | 800 | 6.82 / 5.53 | 117.32 / 144.60 | 294.00 / 225.02 | 989.07 / 827.08 |

The 50-worker p95 fell 16.4%. The 25-worker p95 rose 5.6%. Neither the 500 ms aspiration at 50 workers nor the general 300 ms goal at 25 workers was met. These short, warm, single-host runs do not measure sustained traffic, CPU saturation or production capacity.

A separate TestClient probe of 100 recommended-car reads at concurrency 25 used SQLAlchemy pool and cursor events. Median pool acquisition fell from 73.3 to 5.4 ms, checkout duration from 84.8 to 34.8 ms and statement count from 200 to 100. Per-statement median duration rose from 14.8 to 23.6 ms under contention. One standalone PostgreSQL EXPLAIN ANALYZE measured 0.333 ms execution for the window query and 0.070 ms for a slug lookup. The catalogue no longer needs a second round trip for populated pages. Read handlers release their session within the worker before serialization. No new pool slots or shared caches. Related vehicles load independently, and evidence JSON is parsed once per process.

### Browser measurements

Local Next production on port 3105. The earlier mobile hero waited for hydration to paint even when preloaded. A parser-time preference check enables a responsive background with the existing 35,432 and 37,750 byte mobile images. Desktop retains Next Image. No poster animation delays mobile paint. Cold navigation Lighthouse scores are laboratory samples. The catalogue medians use three runs per route under the same mobile profile. Other profiles have one run per build. Device load varies.

| Route | Fresh mobile baseline LCP s | New mobile LCP s | Range s | Median mobile performance |
| --- | ---: | ---: | --- | ---: |
| Cars | 2.517 | 2.315 | 2.302–2.317 | 96 |
| Motorcycles | 2.545 | 2.302 | 1.833–2.304 | 97 |

The previous Prompt 05 catalogue readings were 2.604 and 2.696 seconds. The new medians meet the 2.5 s target. No field INP measurement.

### Showroom and existing routes

| Page | Mobile performance before / after | Desktop performance before / after | Mobile LCP s | Desktop LCP s | Mobile CLS |
| --- | --- | --- | ---: | ---: | ---: |
| Home | 91 / 96 | 100 / 100 | 1.511 | 0.532 | 0.0013 |
| Discover | 96 / 94 | 100 / 100 | 2.294 | 0.578 | 0.0016 |
| Cars | 96 / 96 | 100 / 100 | 2.315 | 0.627 | 0.0050 |
| Motorcycles | 94 / 97 | 100 / 100 | 2.302 | 0.640 | 0.0053 |
| Porsche 911 GT3 RS | New showroom / 95 | New showroom / 100 | 2.333 | 0.510 | 0.0006 |
| BMW S 1000 RR | New showroom / 93 | New showroom / 100 | 1.435 | 0.353 | 0.0011 |

Each measured route scored 100 for accessibility, SEO and best practices in the final lab profiles. The discovery score dipped two points. No conclusion about a sustained change follows from one navigation. The first showroom pass identified source link styling and accessible names that omitted visible labels. The rerun includes those fixes. Home was measured before the WebKit menu focus fix. The later share dismiss glyph change does not affect initial page content.

## Yamaha archive and studio · 2026-12-24

Local Chrome Lighthouse on the production build at port 3105. Single runs per profile, with a populated four-ID comparison. Accessibility, best practices and SEO scored 100 in all six runs. These are lab observations on one Windows host.

| Route | Mobile performance / LCP ms / CLS | Desktop performance / LCP ms / CLS |
|---|---|---|
| Yamaha | 98 / 1971 / .001 | 100 / 655 / .001 |
| Rossi | 99 / 1668 / .003 | 100 / 577 / .002 |
| Compare | 96 / 942 / .002 | 100 / 267 / .001 |

The initial mobile comparison scored 68 with .406 CLS. Rendering the shared selection on the server removed the large shift. The final interaction guard disables controls during hydration.

Local HTTPX load used one Uvicorn worker, a warm connection pool and 16 requests per client against eight equally weighted routes. These covered two archive queries, car list and brand list, facets, Porsche detail, BMW related machines and the four-ID studio. Each archive read and studio batch uses one SQL query. No new secondary index was justified at this size.

| Clients | Requests | Requests/s | Median ms | p95 ms |
|---|---:|---:|---:|---:|
| 1 | 16 | 56.43 | 16.52 | 25.01 |
| 10 | 160 | 132.19 | 69.17 | 112.06 |
| 25 | 400 | 128.02 | 179.44 | 314.44 |
| 50 | 800 | 101.97 | 325.88 | 1281.11 |

The first 50-client run with full showroom archive responses reached 2569 ms p95. The lighter card response reduced payload and validation. Local build and browser work overlapped parts of these short tests. Repeat with an idle host and longer measurement window before drawing capacity conclusions.

## MOTORVERSE Studio · 2026-12-24

See [graphics measurements](GRAPHICS_PERFORMANCE.md). The initial comparison and Yamaha experiences keep the Three.js renderer behind a separate route and dynamic import. Lighthouse scores cannot establish frame rate.
