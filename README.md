# Relay-POD

`TypeScript` `Fastify` `PostgreSQL` `React`

What happens when the delivery scan arrives first? Relay rebuilds the trip from two simulated carriers and keeps a link to every original scan.

[Run locally](#run-locally) · [REST API](docs/API.md) · [Tests](TESTING.md) · [中文学习笔记](LEARNING_GUIDE_CN.md) · [CI](https://github.com/AlexanderDUYIFU-dev/Relay-POD/actions/workflows/ci.yml)

![The four scans of ARC-1042 and its simulated delivery receipt](docs/lookup.png)

## Replay a shipment

- **ARC-1042** arrives out of order. Import the four scans twice and you get eight raw observations, four timeline entries and one receipt.
- **TIDE-208** includes an unknown carrier code. The tracker keeps the last known status and flags the unfamiliar scan.
- If processing stops mid-batch, the next attempt resumes at the last committed row. [See the recovery test](tests/service.test.ts).

## Run locally

Use Windows x64, PowerShell, Node.js 24, npm and Microsoft Edge. From the repository root run setup once, then start the service.

```powershell
.\scripts\local.ps1 setup
.\scripts\local.ps1 start
```

Open [the tracker](http://127.0.0.1:4173) and try the demo numbers above. To stop, press Ctrl+C, then run `.\scripts\local.ps1 stop`.

Setup installs locked dependencies and a project-local PostgreSQL 17 binary. It creates a random password in the ignored `.env`, migrates the database on port 55438, loads the fixtures and builds the UI. Keep the password with its matching data directory. After editing the UI, run `.\scripts\local.ps1 build`.

## How it works

React → Fastify → Zod adapters → Prisma → PostgreSQL. Each event and its checkpoint share a transaction. Equal timestamps are ordered by status priority and source ID. [Architecture](ARCHITECTURE.md) · [Source fixtures](src/fixtures.json)

## Testing
With the web process stopped, run `.\scripts\local.ps1 test`. The suite writes fixture records to this project's database. See [testing notes](TESTING.md). Optional Compose path with Docker installed and POSTGRES_PASSWORD set to a new random alphanumeric value in the shell: `docker compose up --build`. This path has not run here.

## Limitations and future improvements
Single local instance, trusted inputs and synthetic receipts only. No real carriers, signature verification, authentication or distributed worker leases. Add authenticated imports, explicit correction events, archival policy and worker fencing before multi-instance deployment. See [status](PROJECT_STATUS.md).

---

<sub>Built with Codex assistance. The test notes document what was measured and where the results stop.</sub>
