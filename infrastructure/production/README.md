# MOTORVERSE production runbook

**Hold.** These commands are for a future authorized release on a dedicated systemd Linux host with Nginx directly facing the internet. No provider, production data, DNS, TLS identity or publication has been approved. Use a separate staging host first. Do not copy the working directory, local database, .env, user records, previews or GLBs.

## Capacity and provider checks

A planning floor for light portfolio traffic is 2 vCPU, 4 GiB RAM, 20 GB disk, one Next.js process and one Uvicorn worker. Prefer 8 GiB or build separately. Reserve at least 512 MiB for PostgreSQL with room for backups outside that quota. The development database measured 10,196,659 bytes. Portraits live in users.profile as 96 by 96 RGBA, at most 49,152 base64 characters each before database overhead. Budget 50 MB per 1,000 portraits plus indexes, Garage, reservations, retained backups and logs. No filesystem volume or public bucket is needed for portraits. Check database and disk use monthly. One API process can open up to ten database connections. Reserve separate migration and backup connections.

One local production Chrome sample at 1440px used 1,188,340 bytes for home and 2,245,856 total for eight pages with browser caching and reduced motion. Allow 5 GB per 1,000 similar visits with headroom. No load or real network test was performed. Approved images total 9,753,357 bytes. The six held GLBs alone add 61,098,472 bytes per complete uncached set. Recalculate bandwidth before enabling them.

A candidate free setup is [Oracle Cloud Always Free A1](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) with [Neon Free](https://neon.com/pricing) PostgreSQL. Verify actual capacity, ARM64 installation of locked dependencies, regional availability, quotas, idle reclamation, backup policy, cold starts and outbound Gmail port 587 before accepting. Choose a direct PostgreSQL endpoint that supports the statement timeout options in backend/app/core/database.py, session locks and certificate verification. Test readiness after compute suspension. [Render Free](https://render.com/docs/free) blocks port 587. It cannot run this backend with the existing mail transport. No free tier or zero cost is guaranteed.

## Build a private staged release

Use Bash with Node 24 at /usr/bin/node, npm, Python 3.14 with venv, Git, OpenSSL, PostgreSQL 17 clients and Nginx. Run administrative commands in a dedicated root shell. Use separate non-login identities for the API and web processes. Use a separate unprivileged build account with no production secrets. Substitute a confirmed hostname and the exact approved 40-character GitHub Actions SHA. Require a new release directory. Use HTTPS DNS validation or a provider-managed certificate and automate renewal.

```bash
set -euo pipefail
export HOST=motorverse.example.org
export SHA=REPLACE_WITH_APPROVED_SHA
test "$HOST" != motorverse.example.org
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]]
export RELEASE="/srv/motorverse/releases/$SHA"
id motorverse >/dev/null || useradd --system --user-group --no-create-home --shell /usr/sbin/nologin motorverse
id motorverse-web >/dev/null || useradd --system --gid motorverse --no-create-home --shell /usr/sbin/nologin motorverse-web
id mvbuild >/dev/null || useradd --system --user-group --create-home --shell /usr/sbin/nologin mvbuild
test ! -e "$RELEASE"
install -d -o mvbuild -g mvbuild "$RELEASE"
install -d -m 0750 -g motorverse /etc/motorverse
install -d -m 0700 /etc/motorverse/tls
cd "$RELEASE"
runuser -u mvbuild -- git clone https://github.com/SpMonish84/MOTORVERSE.git .
runuser -u mvbuild -- git checkout --detach "$SHA"
test "$(runuser -u mvbuild -- git rev-parse HEAD)" = "$SHA"
runuser -u mvbuild -- python3.14 scripts/check_media.py
sed "s/motorverse.example.org/$HOST/g" infrastructure/production/web.env.example > /etc/motorverse/web.env
chmod 0644 /etc/motorverse/web.env
runuser -u mvbuild -- bash -ec '
python3.14 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements.lock
backend/.venv/bin/python -m pip check
cd frontend
npm ci --include=dev
set -a
source /etc/motorverse/web.env
set +a
npm run build'
chown -R root:motorverse "$RELEASE"
chmod -R g+rX,o-rwx "$RELEASE"
install -d -o motorverse-web -g motorverse "$RELEASE/frontend/.next/cache"
chown -R motorverse-web:motorverse "$RELEASE/frontend/.next/cache"
```

Only the web template goes into frontend build and runtime. Keep MOTORVERSE_SITE_ORIGIN identical to FRONTEND_ORIGIN. The browser calls the same origin under /api/v1. Internal MOTORVERSE_API_ORIGIN is loopback. Do not add wildcard CORS. Nginx overwrites forwarding headers and Uvicorn trusts only loopback. A CDN in front requires separate trusted proxy configuration before use. Limit public inbound traffic to TCP 80 and 443 with administration restricted separately. Keep 3000, 8000 and database ports private. Do not publish the repository as a static file root.

## Secrets and persistent data

Provision /etc/motorverse/api.env from api.env.example using a secret manager. Use root ownership and mode 0600. No shell interpolation. Supply the production endpoint, database name, non-owner runtime credentials, provider CA at /etc/motorverse/postgres-ca.pem readable by the service, real HTTPS origin and one persistent OTP_KEY for all restarts. Generate with `openssl rand -hex 32` directly into the secret store. Supply the authorized sender, Google App Password and SMTP_FROM in the form "MOTORVERSE <sender-address>". No development secret is copied automatically. Mount a trusted full certificate chain and private key at /etc/motorverse/tls/fullchain.pem and /etc/motorverse/tls/privkey.pem respectively. Keep the key root-only.

Use an independent owner credential for Alembic and a backup role with required read privileges. From a fresh migration shell populated by the secret manager export the API settings with owner POSTGRES_USER and POSTGRES_PASSWORD, plus PGPASSFILE (0600), MV_BACKUP_DIR (encrypted, outside checkout) and RELEASE. Follow the [backup and separate restore drill](../../docs/DEPLOYMENT_READINESS.md#3-backup-restore-drill-and-migration) before changing any existing database. On managed plans that disallow createdb, provision a separate empty restore database through the provider. Never run development seeds. New installations require an approved catalogue-only export with the verified IDs. Alembic alone does not populate the catalogue.

```bash
set -euo pipefail
cd "$RELEASE/backend"
export PGHOST="$POSTGRES_HOST" PGPORT="$POSTGRES_PORT" PGUSER="$POSTGRES_USER" PGDATABASE="$POSTGRES_DB"
test "$PGSSLMODE" = verify-full
test -r "$PGSSLROOTCERT"
test -r "$PGPASSFILE"
umask 077
dump="${MV_BACKUP_DIR:?}/motorverse-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump -Fc --no-owner --no-acl -f "$dump"
sha256sum "$dump" > "$dump.sha256"
sha256sum -c "$dump.sha256"
test -n "${RESTORE_DB:?Set a separate empty database name}"
test "$RESTORE_DB" != "$POSTGRES_DB"
pg_restore --exit-on-error --no-owner --no-acl -d "$RESTORE_DB" "$dump"
POSTGRES_DB="$RESTORE_DB" .venv/bin/alembic upgrade head
POSTGRES_DB="$RESTORE_DB" .venv/bin/alembic check
psql -X -v ON_ERROR_STOP=1 -d "$RESTORE_DB" -c 'SELECT version_num FROM alembic_version; SELECT count(*),count(DISTINCT slug) FROM vehicles; SELECT count(profile) FROM users; SELECT count(*) FROM workshop_builds; SELECT count(*) FROM bookings;'
```

Stop for review. Require mv0008, 105 unique IDs and slugs on a populated release, matching source counts, verified supplement IDs, portrait and Garage integrity, and restore timing. Keep at least seven encrypted daily copies and rehearse restores. After explicit cutover approval and a final backup with writes paused, run these in the migration shell.

```bash
cd "$RELEASE/backend"
.venv/bin/alembic current
.venv/bin/alembic upgrade head
.venv/bin/alembic check
.venv/bin/alembic current
```

Grant the runtime role schema usage and table access for application reads, row locking and mutations including sessions, accounts, Garage, bookings and admin operations. Deny DDL and database ownership. Validate actual grants on staging. Exit the migration shell before starting services.

## Authorized activation only

Run from the administrative shell with HOST and RELEASE set. Confirm DNS, firewall, TLS and previous release path first. Use a dedicated Nginx installation without a competing default site. The configuration is included inside the http block. The web service must never inherit API secrets.

```bash
set -euo pipefail
cd "$RELEASE"
readlink -f /srv/motorverse/current || true
install -m 0644 infrastructure/production/motorverse-*.service /etc/systemd/system/
sed "s/motorverse.example.org/$HOST/g" infrastructure/production/nginx.conf > /etc/nginx/conf.d/motorverse.conf
nginx -t
ln -sfnT "$RELEASE" /srv/motorverse/current
systemctl daemon-reload
systemctl enable motorverse-api motorverse-web
systemctl restart motorverse-api
curl -fsS --retry 6 --retry-connrefused http://127.0.0.1:8000/api/v1/health/ready
systemctl restart motorverse-web
curl -fsS --retry 6 --retry-connrefused http://127.0.0.1:3000/ >/dev/null
systemctl reload nginx
curl -fsS "https://$HOST/api/v1/health/ready"
curl -fsS "https://$HOST/api/v1/workshop/assets"
for url in account/profile admin/overview workshop/local/yamaha.glb; do
  curl -sS -o /dev/null -w "%{http_code}\n" "https://$HOST/api/v1/$url"
done
```

Require an empty registry and 401, 401, 404. Check secure HttpOnly host cookies, same-origin login, recovery, profile persistence, demo bookings, Garage, emailed messages in an approved inbox, media credits and the Yamaha archive after restart. Use the [media manifest](../../docs/PRODUCTION_MEDIA.csv). Serve only approved images and credits through Next. No public GLB or video upload. Never enable preview flags in production.

Rollback under a write freeze. If compatible, restore the previous service files, proxy configuration and secrets from protected versioned storage. Run `ln -sfnT "$PREVIOUS_RELEASE" /srv/motorverse/current`, `systemctl daemon-reload`, `systemctl restart motorverse-api motorverse-web` and `nginx -t && systemctl reload nginx`. Repeat all probes before reopening. For incompatible schemas restore the pre-change dump into a separate empty database using a verified checksum and pg_restore above, without upgrading. Reconcile newer writes, point POSTGRES_DB at the restored database and restart the matching release. Never downgrade over saved profiles or overwrite the live database.
