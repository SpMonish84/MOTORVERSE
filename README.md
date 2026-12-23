# MOTORVERSE — Two Wheels. Four Wheels. One Passion.

Independent portfolio demonstration. No manufacturer affiliation. All prices and reservations simulated. Local foundation and read-only catalogue with simulated configuration previews. See setup for fresh installs.

Start with [scope](docs/PROJECT_BLUEPRINT.md), [setup](docs/DECISIONS.md), [schedule](docs/ROADMAP.md) and [status](docs/PROGRESS.md).
Engineering references cover [architecture](docs/ARCHITECTURE.md), [storage](docs/DATABASE.md), [API](docs/API.md), [security](docs/SECURITY.md) and [operations](docs/DEPLOYMENT.md).
Review [design](docs/DESIGN_SYSTEM.md), [motion](docs/ANIMATIONS.md), [assets](docs/ASSETS.md), [QA](docs/TESTING.md), [performance](docs/PERFORMANCE.md) and [risks](docs/KNOWN_ISSUES.md).

_MOTORVERSE / Foundation_

## Start locally
After stopping any previous session, run in PowerShell terminal 1.
```powershell
Set-Location 'E:\Projects\Web Development Projects\Python Full Stack Projects\MOTORVERSE'
& 'C:\Program Files\Docker\Docker\resources\bin\docker.exe' compose up -d --wait
Set-Location backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed --development
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
In terminal 2 run
```powershell
Set-Location 'E:\Projects\Web Development Projects\Python Full Stack Projects\MOTORVERSE'
$env:npm_config_cache="$PWD\.cache\npm"
$env:NEXT_TELEMETRY_DISABLED='1'
Set-Location frontend
npm.cmd run dev
```
Open [MOTORVERSE](http://localhost:3000), [API docs](http://localhost:8000/docs), [health](http://localhost:8000/api/v1/health) or [readiness](http://localhost:8000/api/v1/health/ready).

## Stop
Press Ctrl+C in both server terminals, then run
```powershell
Set-Location 'E:\Projects\Web Development Projects\Python Full Stack Projects\MOTORVERSE'
& 'C:\Program Files\Docker\Docker\resources\bin\docker.exe' compose stop db
```
Keep .env with the database volume. Changing .env alone does not rotate an initialized PostgreSQL password.
