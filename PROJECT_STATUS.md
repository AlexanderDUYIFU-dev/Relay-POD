# Capability record · 2026-12-12
|Status|Scope|
|---|---|
|Tested|Windows local Node/PostgreSQL, Prisma migration, synthetic ARC/TIDE, replay, tie resolution, interruption, bounded manual retry, API, Edge UI|
|Implemented|GitHub Actions configuration, Dockerfile and Compose definitions|
|Partially Implemented|Single-process recovery. No distributed queue or automatic retries for permanent validation errors|
|Blocked|Container execution without Docker. Hosted CI not run under local-only policy|

The copied Phase 0 proposal stays in the ignored docs/local-archive directory. This file supersedes its implementation roadmap.
