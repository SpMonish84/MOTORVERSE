# MOTORVERSE local environment
See [start and stop commands](../README.md). Only PostgreSQL runs in Compose. Next and FastAPI run on loopback. Basic CI is configured, remote execution pending. The following diagram is a future target.

# Conditional delivery
```mermaid
flowchart LR
 Internet --> TLS[HTTPS reverse proxy]
 TLS --> Web[Next container]
 TLS --> App[FastAPI replicas]
 Web --> App --> DB[(Private Postgres volume)]
 Job[One migration job] --> DB --> Backup[Encrypted snapshot]
```
```mermaid
flowchart LR
 PR --> Locked[Locked installs] --> Lint --> Tests[Unit and PostgreSQL integration] --> Build --> E2E --> Scan --> Approval --> Snapshot --> Migrate --> Release --> Smoke
 Smoke -->|failure| Rollback
```
Plan GitHub Actions with minimal permissions, pinned actions and free quota checks. Local Compose first. Bind DB to loopback only for development, private network in production. Keep bind data under project, review engine-managed storage separately. Nonroot images, health probes, graceful shutdown and structured logs. No hosting selected. Require approved zero-cost HTTPS host, persistent database, secret storage, bandwidth and backup capacity. Otherwise deliver local recorded demo.

Before migration and daily use pg_dump -Fc to protected storage, encrypt, checksum and retain seven daily copies. Test pg_restore --exit-on-error in isolated empty DB, verify revision, counts, FK integrity, sign-in and booking conflict. Never overwrite live data in rehearsal. On failure stop writes, revert compatible image or restore to new DB and switch after verification. Record elapsed recovery time and data gap. External backup destination requires authorization.

_MOTORVERSE / Foundation_
