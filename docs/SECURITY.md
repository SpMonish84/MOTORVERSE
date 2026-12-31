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
New passwords require 8–15 Unicode code points including uppercase, lowercase, a decimal digit and punctuation or a symbol. Login and current-password checks retain legacy lengths through 128 characters without truncation. Start Argon2id at 64 MiB, 3 passes, parallelism 1, benchmark bounded thread pool. Generic credential errors. PostgreSQL atomic counters per IP and normalized account digest, initial 5 failures/15 min per account and 30 attempts/IP/15 min. Proxy limit general API 120/min/IP. Trust forwarded headers only from proxy.

Random 32-byte opaque session, digest only in DB, 30 min idle and 12 h absolute. Production __Host- cookie Secure HttpOnly SameSite=Lax Path=/, no Domain. Revoke on disable or privilege change. Require exact Origin and synchronizer token header on unsafe calls including login. Rotate tokens on login, refresh via bootstrap. No cross-origin grants. HTTPS and HSTS in production.

Limit JSON to 64 KiB, parameterize values and allowlist sorting. Escape output, no raw HTML. CSP default-src 'self', nonce scripts, object-src 'none', base-uri 'none', frame-ancestors 'none', allow blob images/workers only if tested necessary. Test Next hydration with nonce and dynamic rendering. No uploads. Least privilege DB role, separate migration role, ignored local env and host secrets. Audit privileged writes and security events without credentials, tokens or bodies. Log request ID, route template, status and duration. Restrict audit access and purge expired sessions and rate buckets. Review retention before public launch.

_MOTORVERSE / Foundation_

## Discovery · 2026-12-23

Discovery uses public reads and bounded validated request bodies. SQL values are bound and ordering uses allowed fields. Responses omit hidden selections. Search URLs can appear in browser history and server logs. Saved UUIDs, recent views, comparisons, searches and display choices stay in local storage and can be cleared through site data. Blocked storage falls back to in-memory state. The frontend disables framing and MIME sniffing. Keep API origin configuration trusted.

## Vehicle showrooms · 2026-12-23

Only the configured API origin receives server requests. Slugs are constrained before fetching, public visibility is enforced in SQL, and wrong-kind records fail closed. Source links require HTTPS. JSON-LD escapes less-than signs before insertion. Image and recording paths are local. Form values remain in memory. Requests retain the API size limits, no-store policy and redacted failure response. A strict nonce-based CSP remains outstanding because the app uses inline initialization and framework scripts. Existing frame, MIME and referrer policies remain active.

## MOTORVERSE Studio · 2026-12-24

Only known concept slugs and versioned, bounded choice codes reach studio geometry. The application does not load arbitrary model URLs. Stable IDs carry no permission. The backend checks vehicle availability, revision, option group membership and conflicts and sums approved cent values. It rejects extra fields and oversized requests. The client validates saved names and codes, excludes names and prices from links and uses fixed filenames for PNG downloads. Local storage remains accessible to other users of the same browser profile.

## Driver accounts · 2026-12-24

Set ENVIRONMENT=production and FRONTEND_ORIGIN to the exact HTTPS origin before deployment. Route /api/v1 through the frontend proxy and sanitize forwarded addresses at the trusted edge. Development also permits localhost:3000 and 127.0.0.1 ports 3000 and 3105 over HTTP. Set FRONTEND_ORIGIN explicitly for other test ports.

Argon2id verification has three concurrent slots per process. PostgreSQL counts attempts per peer and account digest. Sessions expire at 30 minutes idle or 12 hours absolute. Login and password changes rotate the opaque cookie. Account POSTs check Origin and a token derived from the HttpOnly guest or session cookie. Only digests are stored. Responses use no-store. Account state lives in memory. Guest local storage survives logout. Shared configuration links reveal option codes.

New accounts require a full name, normalized email, internationally valid E.164 phone number, password and matching confirmation. The phone column allows null for existing users. Phone numbers are unverified sign-in identifiers. The login request retains the existing email field and accepts either identifier there. Registration does not require email verification.

All three recovery POSTs under `/api/v1/auth/recovery/` require the normal CSRF cookie, header and allowed origin. The request endpoint returns the same response for unknown addresses and cooldowns. A six-digit email code lasts five minutes with a 60-second resend interval and five guesses. Only an HMAC bound to the address and issue time is stored. Verification consumes it and sets a five-minute HttpOnly cookie with a random grant. Reset requires that grant, email, password and confirmation. Row locks serialize attempts. A resend invalidates the prior challenge and grant. Reset revokes all sessions without signing the member in. Per 15 minutes, each stage permits 40 requests per client IP and 10 per address for issue or 20 per address for verification and reset. See the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

Outside development, configure a private random OTP_KEY of at least 32 characters shared across workers, the authenticated SMTP settings in README and the correct HTTPS FRONTEND_ORIGIN. Use exactly one of STARTTLS or implicit TLS for an external host. Development generates a process-local key if omitted, so restarting invalidates outstanding codes. Never publish Mailpit or expose the inbox to untrusted users.

 Before launch, schedule retention cleanup for expired session and throttle rows and verify TLS, proxy address handling and production limits.

## Reservations and administration · 2026-12-24

Ownership comes from the session. Admin routes check the current database role. Promotion is restricted to an explicitly selected active local member through the CLI documented in README. Promotion and suspension revoke sessions. Suspension only targets members, protecting all administrators. Admin actions write identifiers, timestamps and limited changes in the same transaction. Free text and credentials are excluded from audit changes. Availability edits cannot disable resources with active reservations.

## Account erasure and phone identifiers

POST /api/v1/account/delete takes only current and confirmation (the literal DELETE). It uses the locked authenticated account, Origin and CSRF checks, password verification and a five-attempt throttle. An advisory transaction lock serializes administrator removals and a second active administrator must exist. The account transaction deletes bookings, garage entries, configurations and their items, builds, recovery state, sessions and account-specific authentication buckets. It deletes audit references to the user and owned bookings and removes actor, trace and change details on retained operational events. Vehicle and dealership rows stay intact.

Shared IP throttles remain until expiry. Previously submitted messages, in-flight SMTP, provider records, local Mailpit copies, downloaded exports, backups and independent browser storage on other devices cannot be recalled through this transaction. No persistent outgoing mail queue exists. The initiating browser removes MOTORVERSE preferences and broadcasts deletion to other listening tabs. All server sessions are invalidated.

India must be explicitly selected to submit national numbers. Registration and login normalize them through the same phone library to E.164. Other countries use the international + prefix. Existing accounts without a phone still use email. A phone number is a login identifier, not proof of ownership or a password recovery channel.

## Phase 13A | 2026-12-31

Production rejects non-HTTPS frontend origins. The readiness check requires the expected schema revision. Application logs use route templates and hide query parameters and SQL values. Disable raw access logs and configure proxy throttling as described in [the release checklist](DEPLOYMENT_READINESS.md).
