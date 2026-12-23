# Security gates
Follow [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
```mermaid
sequenceDiagram
 Client->>API: Bootstrap anonymous CSRF
 Client->>API: Credentials, token and Origin
 API->>DB: Atomic throttle and account lookup
 API->>API: Verify Argon2id or dummy hash
 API->>DB: Rotate session and store digests
 API-->>Client: HttpOnly cookie and new CSRF token
 Client->>API: Protected request
 API->>DB: Check expiry, active user, role and owner
 Client->>API: Logout
 API->>DB: Revoke
 API-->>Client: Expire cookie
```
Passwords 15–128 chars, no truncation. Start Argon2id at 64 MiB, 3 passes, parallelism 1, benchmark bounded thread pool. Generic credential errors. PostgreSQL atomic counters per IP and normalized account digest, initial 5 failures/15 min per account and 30 attempts/IP/15 min. Proxy limit general API 120/min/IP. Trust forwarded headers only from proxy.

Random 32-byte opaque session, digest only in DB, 30 min idle and 12 h absolute. Production __Host- cookie Secure HttpOnly SameSite=Lax Path=/, no Domain. Revoke on disable or privilege change. Require exact Origin and synchronizer token header on unsafe calls including login. Rotate tokens on login, refresh via bootstrap. No cross-origin grants. HTTPS and HSTS in production.

Limit JSON to 64 KiB, parameterize values and allowlist sorting. Escape output, no raw HTML. CSP default-src 'self', nonce scripts, object-src 'none', base-uri 'none', frame-ancestors 'none', allow blob images/workers only if tested necessary. Test Next hydration with nonce and dynamic rendering. No uploads. Least privilege DB role, separate migration role, ignored local env and host secrets. Audit privileged writes and security events without credentials, tokens or bodies. Log request ID, route template, status and duration. Restrict audit access and purge expired sessions and rate buckets. Review retention before public launch.

_MOTORVERSE / Foundation_

## Discovery · 2026-12-23

Discovery uses public reads and bounded validated request bodies. SQL values are bound and ordering uses allowed fields. Responses omit hidden selections. Search URLs can appear in browser history and server logs. Saved UUIDs, recent views, comparisons, searches and display choices stay in local storage and can be cleared through site data. Blocked storage falls back to in-memory state. The frontend disables framing and MIME sniffing. Keep API origin configuration trusted.
