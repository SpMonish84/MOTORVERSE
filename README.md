# MOTORVERSE

[Local vehicle image setup and pending rights](docs/VEHICLE_IMAGES.md)

**Two Wheels. Four Wheels. One Passion.**

MOTORVERSE is an independent automotive and motorsport portfolio project by [S P Monish](https://github.com/SpMonish84). Its working core is a vehicle discovery and comparison API backed by PostgreSQL, with a cinematic Next.js homepage, searchable discovery, comparison table and browser-local garage. No public deployment or manufacturer affiliation.

[API guide](docs/API.md) · [Database diagram](docs/DATABASE.md) · [Test strategy](docs/TESTING.md) · [Changelog](CHANGELOG.md)

## Why this project

Comparisons can mislead when one motorcycle reports dry weight, another reports kerb weight, and a third has no published figure. MOTORVERSE keeps those measures separate, records sources and preserves unknown values. The goal is to connect reliable discovery to interactive configuration, personal garages and simulated reservations.

| Working today | Scope |
|---|---|
| Catalogue | 105 development entries across 16 categories, with filters, search and deterministic pagination |
| Comparison | Two to four vehicles, normalized units, missing values and separate weight bases |
| Price preview | Server-calculated demo prices for two vehicles, with defaults and incompatible option checks |
| Database integrity | One active reservation per slot and driver-hour, tested with concurrent PostgreSQL transactions |
| Quality | 66 backend tests passed locally with 96.73% statement coverage on 2026-12-24 |

Explore the [Yamaha archive](docs/YAMAHA_COLLECTION.md), [Rossi and MotoGP history](docs/YAMAHA_MOTORSPORT.md) and [comparison studio](docs/COMPARISON_ENGINE.md).

Fifty entries have partial technical sheets. Another 55 await specification research. Configurator prices are simulated. Archive launch prices are historical. [Register](http://localhost:3000/register) or [log in](http://localhost:3000/login) for the [dashboard](http://localhost:3000/account), [garage](http://localhost:3000/account/garage), [Studio builds](http://localhost:3000/account/builds) and [settings](http://localhost:3000/account/settings). Run Alembic through mv0005 first. Existing members can still sign in with email. New members can use their normalized phone number with country code or their email address. Guests can still explore, compare and build. The dashboard offers to copy guest saves once per browser profile. Try a simulated [test drive](http://localhost:3000/book/porsche-911-gt3-rs) or [test ride](http://localhost:3000/book/ducati-panigale-v4). Manage [reservations](http://localhost:3000/account/bookings) after sign-in.

## MOTORVERSE Studio

**Your Machine. Your Identity.** Open [the studio](http://127.0.0.1:3105/configurator) to customise the original [R-Sport](http://127.0.0.1:3105/configurator/r-sport) or [GT](http://127.0.0.1:3105/configurator/gt). Both support 3D orbit, static fallback, server-priced options, saved builds, sharing and print. See [studio controls](docs/CONFIGURATOR.md), [rights register](docs/3D_ASSETS.md), [configuration rules](docs/CONFIGURATION_RULES.md) and [performance](docs/GRAPHICS_PERFORMANCE.md).

## Architecture

```mermaid
flowchart LR
    Browser --> Web[Next.js App Router]
    Web -->|API proxy| API[FastAPI]
    API --> Services[Validation and pricing]
    Services --> Queries[SQLAlchemy Core]
    Queries --> DB[(PostgreSQL 17)]
    Alembic --> DB
```

| Directory | Responsibility |
|---|---|
| frontend/ | React 19, Next.js 16, strict TypeScript and Tailwind CSS |
| backend/app/ | FastAPI routers, Pydantic schemas, services, SQLAlchemy models and Psycopg queries |
| backend/migrations/ and backend/tests/ | Alembic revisions and PostgreSQL integration tests |
| docs/ | Architecture, API contracts, data sources, decisions and release plans |
| .github/workflows/ | Continuous integration |
| infrastructure/, scripts/ and tests/ | Reserved for operational tooling, end-to-end and load tests |

## Run locally on Windows

Use PowerShell, Git, Python 3.14, Node.js 24, npm 11 and a running Docker engine with Compose v2. The tested setup uses ports 3000, 8000 and 5432. If Docker is outside PATH, add its directory to the current shell with `$env:Path="C:\Program Files\Docker\Docker\resources\bin;$env:Path"`.

### First checkout

The source repository is public. Run once with a fresh database volume. The setup generates a random local database password from [.env.example](.env.example) and preserves an existing .env.

```powershell
git clone https://github.com/SpMonish84/MOTORVERSE.git
Set-Location MOTORVERSE
$env:npm_config_cache="$PWD\.cache\npm"
$env:PIP_CACHE_DIR="$PWD\.cache\pip"
if (!(Test-Path .env)) {
  python -c "import secrets,pathlib; pathlib.Path('.env').write_text(pathlib.Path('.env.example').read_text().replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD='+secrets.token_hex(32), 1))"
}
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend/requirements.lock
npm.cmd --prefix frontend ci
```

### Local email and password recovery

For an existing checkout, add missing SMTP variables from `.env.example` to the private `.env` and restart the API. Run `docker compose --profile mail up -d mailpit` from the project root. Use [the local inbox](http://127.0.0.1:8025) to view the welcome, reset code and password change messages. This inbox captures mail locally. Open [Forgot password](http://localhost:3000/forgot-password) to request a code. Use the same browser for verification and reset, then sign in again. No SMS or phone ownership checks are involved.

### Start the database and API

Run from the repository root. The development seed preserves existing slugs and enriches eligible untouched records with sourced specifications.

```powershell
docker compose up -d --wait
Set-Location backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed --development
.\.venv\Scripts\python.exe -m app.appointments --seed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Demo reservations and local administration

Run the appointments seed again to extend the next 14 days. Fictional Motorverse labs in Bengaluru, Chennai, Hyderabad, Mumbai and Delhi offer one-hour slots Tuesday through Sunday at 09:30, 11:30, 14:30 and 16:30 IST. Existing appointments and disabled slots survive reseeding. No dealer, email or SMS service is connected.

Register a local member first. From the backend directory, replace the example address with that member's exact registered email.

```powershell
.\.venv\Scripts\python.exe -m app.appointments --promote "member@example.test"
```

Promotion revokes existing sessions. Sign in again to open [Administration](http://localhost:3000/admin). Only the CLI grants admin access. The dashboard can suspend customers, manage upcoming availability, review bookings and change catalogue summaries, visibility, featured and booking flags. Manufacturer evidence remains read-only.

In a second terminal at the repository root, run `npm.cmd --prefix frontend run dev`. Open the [landing page](http://localhost:3000), [Swagger UI](http://localhost:8000/docs), [readiness probe](http://localhost:8000/api/v1/health/ready) or [featured vehicles](http://localhost:8000/api/v1/vehicles/featured). See the [API examples](docs/API.md) to compare machines and preview options.

Stop both servers with Ctrl+C. Run `docker compose stop db` from the root to retain the volume. Keep the matching .env private. Editing the file alone will not rotate an initialized database password.

## Verify changes

With PostgreSQL running, execute from the root. Pytest creates and drops an isolated database, so the local role needs CREATEDB.

```powershell
Push-Location backend
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\ruff.exe check .
..\frontend\node_modules\.bin\pyright.cmd
.\.venv\Scripts\alembic.exe check
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-fail-under=80
Pop-Location
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run build
```

## Release boundaries

- **Security** — Keep services on loopback. Public writes are limited to stateless comparison and preview requests. [Security plan](docs/SECURITY.md) and [known issues](docs/KNOWN_ISSUES.md) cover the work required before public access.
- **Performance** — Targets include API p95 below 300 ms and LCP at or below 2.5 s. [Local measurements](docs/PERFORMANCE.md) cover a small catalogue. Production performance remains unverified.
- **Roadmap** — Review sources and asset rights, extend verified vehicle evidence, then verify production delivery and email ownership. See [milestones](docs/ROADMAP.md) and [progress](docs/PROGRESS.md).
- **Attribution** — See the [rights register](docs/ASSETS.md) and [asset manifest](docs/ASSET_MANIFEST.csv). Includes editorial photos and concept artwork. The two procedural 3D concepts are original. No manufacturer 3D models are distributed.

## Homepage review
The hero, split discovery, featured rail, engineering panels, two-image studio, race series, comparison and garage work without WebGL. Category imagery is separate from vehicle evidence. See [production browser checks](docs/TESTING.md). Production builds use MOTORVERSE_API_ORIGIN if set or expect same-origin routing. Set MOTORVERSE_SITE_ORIGIN only for an approved canonical website.

## Discovery · 2026-12-23

Browse [cars](http://localhost:3000/cars), [motorcycles](http://localhost:3000/motorcycles) or [Find My Machine](http://localhost:3000/discover). Share filtered URLs or save vehicles locally. See [evidence by vehicle](docs/SPECIFICATIONS.csv) and [ranking rules](docs/API.md). Before a local production build set MOTORVERSE_API_ORIGIN to http://127.0.0.1:8000 for API rewrites and MOTORVERSE_SITE_ORIGIN to the frontend origin for absolute canonical and Open Graph URLs.

## Vehicle showrooms · 2026-12-23

Open the [911 GT3 RS](http://localhost:3000/cars/porsche-911-gt3-rs) or [S 1000 RR](http://localhost:3000/motorcycles/bmw-s-1000-rr) from a catalogue. Inspect manufacturer references, switch units, estimate ownership expenses or print specifications. Vehicle pages require a live FastAPI service. The shared showroom supports incomplete records. [Calculation methods](docs/OWNERSHIP.md) and [review limitations](docs/KNOWN_ISSUES.md) describe the evidence boundaries.

## Transactional email

The checked-in example targets the private Mailpit inbox. Local capture never forwards to an internet mailbox. Empty SMTP_HOST disables delivery in development. For real delivery use a verified provider sender and authenticated SMTP submission. Set the following only in the backend process environment or the ignored project-root .env. Replace all placeholders locally. Do not expose SMTP settings to Next.js.

```dotenv
SMTP_HOST=<provider submission hostname>
SMTP_PORT=587
SMTP_STARTTLS=true
SMTP_SSL=false
SMTP_USER=<provider SMTP login>
SMTP_PASSWORD=<provider SMTP credential>
SMTP_FROM="MOTORVERSE <verified-address@your-domain>"
FRONTEND_ORIGIN=<actual frontend origin>
```

For Gmail, use the following values instead of the placeholders above. Keep the existing database, frontend origin and OTP settings. Enter the full address and a 16-character Google App Password from the same account with grouping spaces removed. Keep the sender line after the login so the local dotenv loader can expand it. For a process environment, supply the fully expanded sender instead.

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_STARTTLS=true
SMTP_SSL=false
SMTP_USER=your-address@gmail.com
SMTP_FROM="MOTORVERSE <${SMTP_USER}>"
SMTP_PASSWORD=<private app password>
```

Use [Google App Passwords](https://myaccount.google.com/apppasswords) with two-step verification enabled. Do not use the normal account password. Restart the backend after editing. A TLS handshake alone does not verify credentials or inbox receipt. Mailbox access is not required by the running app.

For implicit TLS use port 465, SMTP_SSL=true and SMTP_STARTTLS=false. Configure sender authentication and any sandbox recipient approvals in the provider console. In production also set ENVIRONMENT=production, HTTPS FRONTEND_ORIGIN and a persistent private OTP_KEY of at least 32 random characters shared by all workers. Preserve existing keys and database credentials. Restart the API after a change. Leave the development environment in place for loopback HTTP testing.

Delivery runs after a successful transaction. One retry covers transient connection failures and explicit temporary DATA rejection. Lost acknowledgements are never retried automatically. There is no durable mail queue. A mail failure does not undo registration. For a failed OTP request, wait at least 60 seconds before requesting another. Use the newest code within five minutes.

Transport logs identify capture, external or disabled mode without addresses or codes. Acceptance means the SMTP server took responsibility for the message. Verify independently using a controlled fresh registration and recovery request, provider events, inbox and spam folder. Confirm one personalized welcome and one OTP, then complete reset privately. Never post login details, OTPs or raw mail logs.

## Catalogue staging

See [workbook export and dry-run validation](docs/SPEC_IMPORT.md). No import is published by this command.
