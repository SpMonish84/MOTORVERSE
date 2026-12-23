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
