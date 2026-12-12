# Capability record · 2026-12-12
|Status|Scope|
|---|---|
|Tested|Windows local Node/PostgreSQL, Prisma migration, synthetic ARC/TIDE, replay, tie resolution, interruption, bounded manual retry, API, Edge UI|
|Implemented|GitHub Actions configuration, Dockerfile and Compose definitions|
|Partially Implemented|Single-process recovery. No distributed queue or automatic retries for permanent validation errors|
|Blocked|Container execution without Docker. See [Actions](https://github.com/AlexanderDUYIFU-dev/Relay-POD/actions) for hosted checks|
