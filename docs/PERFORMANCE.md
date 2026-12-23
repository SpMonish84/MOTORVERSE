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
