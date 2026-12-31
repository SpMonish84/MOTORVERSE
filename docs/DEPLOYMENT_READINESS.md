# Phase 13A release gate

**Hold for staging approval.** No deployment or live migration was performed. The example domain below is deliberately reserved. Replace it with the approved hostname. Commands use PowerShell 7, Python 3.14, Node 24 and PostgreSQL 17 tools. Run each block from the repository root in a fresh shell with the appropriate secret store attached. Stop on any nonzero exit. Do not run the deployment steps until authorized.

## Production preparation update

See the [single-host deployment runbook](../infrastructure/production/README.md) for staged Linux commands, capacity assumptions, provider checks and service templates. The older evidence below describes previous milestones. The local 8000 and 8001 API processes now serve mv0008 with healthy readiness and guest profile 401. The 3105 frontend proxy reaches all six local pilots. Local validation does not constitute hosted approval.

## Evidence and limits

- Phase 12K confirmed six working local pilots. No changes to assets, records, login flow or Garage layouts. Production-mode TestClient on loopback returned an empty model registry and 404 for sample private GLBs even with both opt-ins enabled. Checked secure guest cookie flags and readiness with a temporary test key. The actual production host and proxy remain untested.
- The local database passed `alembic current`, `alembic heads` and `alembic check`. A synthetic PostgreSQL database at mv0006 was dumped in custom format and restored to a different empty database. Upgrade to mv0007 and schema check passed with the same 105 ID/slug pairs. No user records were copied. No production database was supplied. Readiness now returns 503 outside development on a missing or mismatched revision. Update the expected revision in backend/app/api/v1/health.py and its test with the next migration.
- Local Gmail STARTTLS returned 220 and authentication returned 235. No email sent during this audit. Verify external delivery after production secrets are installed. The development .env has no persistent OTP_KEY. The production process must not rely on a generated development key.
- Session review covered Argon2, hashed session identifiers, 30-minute idle and 12-hour absolute limits, secure HttpOnly SameSite=Lax host cookies, exact-origin CSRF and session revocation. Database-backed 15-minute throttles cover login and registration (30 per IP, 5 per identifier), recovery (40 per IP per stage, 10 issues or 20 attempts per identifier), password changes and deletion. Confirm client IP forwarding and enforce global request limits at the edge. Check expired row retention policy and alerting.
- Admin endpoints require a current administrator. Regression cases cover session ownership, input validation, throttling, deletion and last-admin protection. Deletion uses password and confirmation checks. Personal Garage rows and workshop builds are owner-scoped. API errors use request IDs. Logs use route templates, exclude submitted values and redact SQL parameters. Disable raw access, query, mail-body and session logging at the proxy and host.
- Production frontend built in a separate tracked-file workspace using existing locked dependencies. Five focused Chrome scenarios passed for discovery, search, invalid routes, home media and navigation, comparison persistence and responsive widths from 360 to 1920. The local API served test data. Real devices, hosted latency, browser accessibility and cross-domain delivery remain open.
- Test drives and rides are simulated. Booking and confirmation explicitly say so. No real dealer scheduling, payment or appointment is provided. Preserve the simulator labels. Never import test users, appointments or personal data into a new production service.

## Phase 12M release update

- [ ] Apply `mv0008` with the migration steps below. The nullable users.profile JSONB addition has no backfill. Allow for an exclusive schema lock. Keep a pre-change backup. Downgrade refuses to discard populated profiles. Restore privately to a separate database if necessary.
- [ ] Restart every API worker and rebuild the frontend together. GET /api/v1/account/profile must return 401 for a guest. A 405 indicates an old backend. Confirm the four account tabs, legacy redirect and a session restored from durable cookies on the approved HTTPS origin.
- [ ] Check Yamaha and both motorsport landing pages for actual content even after a build without API access. HTTP 200 alone cannot identify a cached outage.
- [ ] Reconfirm delivery on the target host. Development Gmail authentication and the three test messages were verified in the approved inbox. Bookings have in-app confirmation and calendar export only.

## 1. Secrets and origins

- [ ] Configure server-only `ENVIRONMENT=production`, `FRONTEND_ORIGIN=https://motorverse.example.org` (bare origin), `POSTGRES_HOST`, `POSTGRES_PORT=5432`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `PGSSLMODE=verify-full` and `PGSSLROOTCERT` pointing to the provider CA. Use a restricted runtime role and an authorized migration role. Supply database credentials through the secret manager.
- [ ] Generate one random `OTP_KEY` of at least 32 characters in the secret store. Use the same value on all API workers and retain it across restarts. Keep it independent of SMTP and database passwords.
- [ ] Configure `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_STARTTLS=true`, `SMTP_SSL=false`, `SMTP_USER` (approved sender), `SMTP_PASSWORD` (Google App Password) and `SMTP_FROM=MOTORVERSE <sender-address>` matching that mailbox. Test welcome, reset OTP and password-change notifications with an authorized external inbox. Check quotas and bounce monitoring. Delivery has no durable queue.
- [ ] Unset `MOTORVERSE_YAMAHA_PILOT`, `MOTORVERSE_STUDIO_PILOTS`, `MV_ISOLATED`, `MV_MAILPIT` and `MV_TEST_PILOT`. Set `MOTORVERSE_PUBLIC_BUILD=1` on both services. No private values belong in frontend variables, source control or build logs.

## 2. Public artifact and media

Use a fresh checkout of the CI-approved SHA. Do not copy the development folder. The following example assumes a same-host API listener. For separate services replace the API origin with the reachable private listener and use the same value at build and runtime.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:MOTORVERSE_SITE_ORIGIN = 'https://motorverse.example.org'
$env:MOTORVERSE_API_ORIGIN = 'http://127.0.0.1:8000'
$env:MOTORVERSE_PUBLIC_BUILD = '1'
python scripts/check_media.py
if (Test-Path frontend/public/vehicle-preview) { throw 'Private preview folder' }
$allow = @{}
foreach ($row in (Import-Csv docs/PRODUCTION_MEDIA.csv)) {
  if ($row.Release -eq 'hold') {
    if (Test-Path -LiteralPath $row.Path) { throw "Private media present: $($row.Key)" }
  } else {
    if ((Get-FileHash -LiteralPath $row.Path).Hash -ne $row.SHA256) { throw "Media changed: $($row.Key)" }
    $allow[(Resolve-Path -LiteralPath $row.Path).Path] = $true
  }
}
Get-ChildItem frontend/public -File -Recurse | Where-Object Extension -Match '^\.(glb|gltf|mp4|webm|webp|png|jpe?g|avif)$' | ForEach-Object {
  if (!$allow.ContainsKey($_.FullName)) { throw "Unlisted media: $($_.Name)" }
}
Set-Location frontend
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

[Production media manifest](PRODUCTION_MEDIA.csv) covers 296 files. The 44 tracked images are eligible under existing project records with applicable notices retained. See [rights register](ASSETS.md) and [archive credits](YAMAHA_ASSETS.csv). This is an inventory review, not independent legal clearance. Exclude all 115 source files, 12 Studio previews and two unmapped derivatives in addition to all 105 supplied references, ten home images including posters, two films and six local GLBs. Preserve all originals privately. The six GLBs have supplied licences but no production approval. Carry attribution, adaptation notices and share-alike terms where applicable. The unrelated GT3 RS inspection map remains blocked.

Public catalogue mappings cover 18 entries with 19 files including the labelled GT3 RS render. Studio excludes artist renders, leaving 17 with photography and 88 without. Unavailable labels, a neutral hero, credited discovery and engineering alternatives and disabled private models are intentional. Standalone pilot builds require their local files to reopen. Do not erase saved builds. Review [specification gaps](SPEC_GAPS.md) and [all 105 source records](CATALOGUE_AUDIT.csv) before signing off.

## 3. Backup, restore drill and migration

- [ ] Approve a private encrypted backup destination, retention (at least seven daily copies), access restrictions and recovery targets. Use a dedicated production shell. Set `PGPASSFILE` to a restricted password file and `MV_BACKUP_DIR` to an encrypted volume outside the checkout. Configure PostgreSQL TLS as above. Quiesce writes before the final snapshot. Test the backup on a separate, empty database. Never run development seeds against production.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:PGHOST=$env:POSTGRES_HOST
$env:PGPORT=$env:POSTGRES_PORT
$env:PGUSER=$env:POSTGRES_USER
$live=$env:POSTGRES_DB
if (!$live -or !$env:MV_BACKUP_DIR -or !$env:PGPASSFILE) { throw 'Missing backup settings' }
$stamp=Get-Date -Format yyyyMMddHHmmss
$dump=Join-Path $env:MV_BACKUP_DIR "motorverse-$stamp.dump"
pg_dump -Fc --no-owner --no-acl --file=$dump --dbname=$live
(Get-FileHash $dump).Hash | Set-Content "$dump.sha256"
$copy="mv_restore_$stamp"
createdb $copy
if ((Get-FileHash $dump).Hash -ne (Get-Content "$dump.sha256")) { throw 'Checksum mismatch' }
pg_restore --exit-on-error --no-owner --no-acl --dbname=$copy $dump
Set-Location backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.lock
$env:POSTGRES_DB=$copy
.\.venv\Scripts\alembic.exe current
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\alembic.exe check
psql -X -v ON_ERROR_STOP=1 -d $copy -c 'SELECT version_num FROM alembic_version; SELECT count(*),count(DISTINCT slug) FROM vehicles; SELECT count(*) FROM workshop_builds; SELECT count(*) FROM bookings;'
```

- [ ] Require mv0008, 105 unique catalogue IDs/slugs for a populated release and matching source/backup counts. Compare ID/slug pairs, evidence, users, sessions, Garage and booking integrity privately. Reconcile 43 ID-bound supplement records before release. For an empty installation provision an approved catalogue-only import preserving IDs first. No production dataset or provider has been approved here.
- [ ] Only after approval, in a **fresh production shell** confirm the live target and run one migration job.

```powershell
Set-Location backend
.\.venv\Scripts\alembic.exe current
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\alembic.exe check
```

## 4. Start and smoke checks after authorization

Use separate supervised processes with the environment above. Restrict trusted forwarded addresses to the actual proxy. Route /api/v1 directly to the API, everything else to Next. Apply TLS, HSTS, request and body limits, edge throttling and safe logs. Block /vehicle-preview and /api/v1/workshop/local. Keep Mailpit and database ports private.

```powershell
# API shell from repository root
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips 127.0.0.1 --no-access-log

# Web shell from repository root with the three frontend settings above
Set-Location frontend
npm.cmd run start -- -p 3000

# Separate smoke-test shell
$site=$env:MOTORVERSE_SITE_ORIGIN
curl.exe -fsS "$site/api/v1/health"
curl.exe -fsS "$site/api/v1/health/ready"
curl.exe -fsS "$site/api/v1/workshop/assets"
curl.exe -s -o NUL -w "%{http_code}" "$site/api/v1/admin/overview"
```

Expect two healthy responses, an empty model registry and 401 for an unauthenticated admin request. Confirm 403 for a signed-in non-admin, secure cookies, CSRF rejection, login/logout, recovery, booking demo wording, Garage and responsive navigation before traffic. Check monitoring, redaction, incident owner, real-device accessibility and restore time. Require an explicit release decision.

## 5. Rollback

Keep the previous signed artifact, configuration and backup checksum. On failed readiness or data mismatch stop writes and route traffic away. Revert to the previous approved application and environment only when schema compatible. Otherwise restore the verified pre-change dump to a **new** database using the restore commands above, skipping the upgrade. Verify its revision and counts, reconcile any later writes, update POSTGRES_DB in the secret manager, restart the previous processes and repeat smoke checks before reopening traffic. Do not downgrade mv0007 over standalone builds or overwrite the live database. Record downtime and potential write loss.
