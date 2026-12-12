# Relay | Global Logistics Tracking & Proof of Delivery

## Overview and problem
Two simulated carriers report scans in different formats, sometimes late or twice. Relay reconstructs shipment history from occurrence time and keeps the original payload behind every accepted scan. All numbers, locations in the itinerary and receipts are fixtures.

![Verified browser flow](docs/lookup.png)

## Key features and architecture
React → Fastify REST → Zod adapters → Prisma → PostgreSQL 17. An import job stores its batch before converting rows. A transaction couples each accepted scan to its checkpoint. Replaying a batch cannot create a second copy of an event. View the [design](ARCHITECTURE.md), [API](docs/API.md) and [Chinese walkthrough](LEARNING_GUIDE_CN.md).

## Installation and quick start
Windows x64, PowerShell, Edge. The delivered folder includes an ignored local Node 24/npm runtime and database. **From this folder** run the following command, then visit http://127.0.0.1:4173.

```powershell
.\scripts\local.ps1 start
```

For a clean clone provide Node 24 and npm on PATH. Run `.\scripts\local.ps1 setup` first. It installs locked dependencies, generates an ignored local password, initializes PostgreSQL on loopback port 55438, migrates, seeds and builds. Keep .env with the data directory. If scripts are restricted, use a permitted PowerShell session. After changing code, run `.\scripts\local.ps1 build`. End the web process with Ctrl+C and run `.\scripts\local.ps1 stop` to stop the database.

## Usage examples
Select **Arc Express** and search **ARC-1042** to inspect four scans and receipt POD-1042-9C. Click **TIDE-208** for an exception with one unmapped code. [Import examples](docs/API.md) use PowerShell.

## Testing
With the web process stopped, run `.\scripts\local.ps1 test`. The suite writes fixture records to this project's database. See [testing notes](TESTING.md). Optional Compose path with Docker installed and POSTGRES_PASSWORD set to a new random alphanumeric value in the shell: `docker compose up --build`. This path has not run here.

## Limitations and future improvements
Single local instance, trusted inputs and synthetic receipts only. No real carriers, signature verification, authentication or distributed worker leases. Add authenticated imports, explicit correction events, archival policy and worker fencing before multi-instance deployment. See [status](PROJECT_STATUS.md).
