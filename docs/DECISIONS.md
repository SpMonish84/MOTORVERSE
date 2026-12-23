# MOTORVERSE • Foundation decisions

Root `E:\Projects\Web Development Projects\Python Full Stack Projects\MOTORVERSE`. Windows 11 build 22621, 32 GiB memory, T1200 4096 MiB, ~243 GiB free on E before installation. Git 2.49.0 with identity configured. npm 11.12.1 registry reachable. Node 24.15.0 and Python 3.14.5 worked with the locked packages. No interpreter replacement. Docker CLI and daemon 28.5.1 via absolute path, Compose 2.40.3, PostgreSQL 17.12 in Docker. Host psql unnecessary. Use Compose managed storage and bind only to loopback. No Redis or Celery yet.

## Reproduce on a fresh checkout
From the project root only on first setup with an empty database volume.
```powershell
$env:npm_config_cache="$PWD\.cache\npm"
$env:PIP_CACHE_DIR="$PWD\.cache\pip"
if (!(Test-Path .env)) {
  python -c "import secrets,pathlib; pathlib.Path('.env').write_text(pathlib.Path('.env.example').read_text().replace('PASSWORD=', 'PASSWORD='+secrets.token_hex(32)))"
}
python -m venv backend\.venv
.\backend\.venv\Scripts\python -m pip install --only-binary=:all: -r backend/requirements.lock
npm.cmd --prefix frontend ci
```
Then follow [startup](../README.md). npm exact pins and package-lock.json include UI, 3D, forms, state and Pyright. Python requirements.lock is the pip freeze snapshot of the dedicated Windows environment. Validate Linux in CI. No lock regeneration without validation. Use TypeScript 5.9.3 and ESLint 9.39.5 for peer compatibility. shadcn uses components.json, Tailwind 4 and cn helper. No component templates installed. Use system font fallbacks pending licensed assets.

Health uses sync SQLAlchemy in FastAPI worker threads, with bounded pool and lifespan cleanup. Revisit async I/O with domain repositories. Alembic now imports app.models.catalog.metadata. Revision mv0001 adds 19 tables. Core expressions keep joins explicit. Configuration exclusions are symmetric pairs stored once by sorted UUID. Test sessions use a private random database and override only the Alembic connection URL and in-process database name. Development seed available. Next proxies local /api/v1 to port 8000. Change internal destination before containerizing web. Development only.

## Installed versions
- @hookform/resolvers 7.0.26
- @react-three/drei 10.7.9
- @react-three/fiber 9.8.2
- @tanstack/react-query 5.108.9
- class-variance-authority 0.7.1
- clsx 2.1.1
- gsap 3.15.1
- lucide-react 1.96.0
- motion 15.0.3
- next 16.5.3
- react 19.3.1
- react-dom 19.3.1
- react-hook-form 7.94.0
- tailwind-merge 3.7.3
- three 0.188.0
- tw-animate-css 1.5.0
- zod 4.6.7
- zustand 5.1.1
- @tailwindcss/postcss 4.3.5
- @types/node 24.19.5
- @types/react 19.3.4
- @types/react-dom 19.3.0
- @types/three 0.188.0
- eslint 9.39.5
- eslint-config-next 16.5.3
- pyright 1.1.414
- tailwindcss 4.3.5
- typescript 5.9.3
- alembic==1.20.1
- argon2-cffi==25.1.0
- fastapi==0.168.4
- httpx==0.29.0
- psycopg==3.3.10
- pydantic==2.14.4
- pydantic-settings==2.16.4
- pytest==9.2.0
- pytest-cov==7.1.0
- ruff==0.17.8
- SQLAlchemy==2.1.10
- uvicorn==0.58.0

## Permanent GitHub workflow

The owner authorizes routine pushes after every development prompt that changes MOTORVERSE. This supersedes earlier no-push instructions. Verify the authenticated account is SpMonish84, origin is https://github.com/SpMonish84/MOTORVERSE.git and visibility is public before publishing. Keep main as default and the repository public. Publish reviewed source only. Do not deploy without separate approval.

1. Complete the implementation. Inspect all modified files and preserve unrelated changes. Run relevant tests, lint, type checks and builds. Fix recoverable failures and rerun checks.
2. Update affected documentation, docs/PROGRESS.md, docs/KNOWN_ISSUES.md and CHANGELOG.md with actual results, dates and limitations.
3. Check for secrets, personal data, unlicensed media, generated dependencies and caches. Never expose credentials. Stage only relevant changes, inspect the staged diff and check whitespace.
4. Create meaningful Conventional Commits with a descriptive title and detailed body covering applicable changes, validation and remaining work. Use feat, fix, docs, style, refactor, perf, test, build, ci or chore. No empty or fabricated history.
5. Fetch and inspect upstream history. Respect branch protections. Never force-push, rewrite published history, delete remote branches or push broken builds to main. Use a clearly identified wip/ branch if incomplete work needs a remote checkpoint. Use a review branch if required by protection rules.
6. Push to the verified repository, compare local and remote commit SHAs and inspect GitHub Actions for that SHA. Fix introduced CI failures in follow-up commits, validate and recheck. Report branch, commit, synchronization, CI and blockers. If identity or authentication fails, continue safe local work and pause publication until resolved.

## Homepage integration
The repository was public at inspection. No deployment. Next renders the initial shell statically. Experience owns modal, shortlist and comparison state. TanStack Query caches results for one minute. Zod validates GET vehicles, featured and specifications plus POST compare. Fetch timeout is 6.5 seconds with explicit retry. Garage stores only UUIDs locally. Studio switches artwork only. Move client search to server pagination as inventory grows.

## Discovery · 2026-12-23

Use deterministic SQL scoring with visible match reasons so sparse inventory remains auditable. Store filters in the URL and personal selections in the browser. Cap recently viewed vehicles at ten unique IDs and comparison at two. Preserve the existing garage key. Defer new indexes until plans at realistic inventory size justify them.

## Vehicle showrooms · 2026-12-23

Use a single window count with paginated rows. Empty later pages repeat the count within the same repeatable-read snapshot. Keep the pool at five plus five overflow connections. The busiest synchronous handlers now return connections before serialization. Separate source sheets protect year and market boundaries. Avoid deriving ratios from different sheets. See [ownership assumptions](OWNERSHIP.md).
