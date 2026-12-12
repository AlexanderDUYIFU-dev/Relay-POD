# Local REST API
`GET /health` executes SELECT 1. All other routes below use /api/v1. Bodies and responses are JSON.

|Method and route|Result|
|---|---|
|POST /imports|carrierCode, trackingNumber, events (1–100 objects). Synchronous job with id, shipmentId, attempts, cursor, status, error. 201 accepted and completed, 422 row failed. Earlier rows remain committed.|
|GET /jobs/:id|Job with raw rows in input order. Cursor is the next zero-based position.|
|POST /jobs/:id/retry|Resume a failed job. Max three total attempts. 409 on persistent failure. Completed jobs are unchanged.|
|GET /shipments?carrierCode=ARC&trackingNumber=ARC-1042|Shipment id, carrier, events ascending in UTC, warnings, currentStatus and proof.|
|GET /shipments/:id/events|Chronological events including sourceId and rawId.|
|GET /shipments/:id/status|Current status and warnings.|
|GET /shipments/:id/proof|Object containing proof or null.|

400 invalid query/envelope, 404 missing entity. ARC accepts id, scan, when (offset required), city and optional receipt. TIDE accepts key, checkpoint {code, unix, hub} and optional slip. See src/fixtures.json. Changed content under an existing source ID fails. Unknown codes remain visible.
```powershell
$api='http://127.0.0.1:4173/api/v1'
$fixtures=Get-Content -Raw src/fixtures.json | ConvertFrom-Json
$job=Invoke-RestMethod "$api/imports" -Method Post -ContentType application/json -Body ($fixtures[0] | ConvertTo-Json -Depth 8)
Invoke-RestMethod "$api/jobs/$($job.id)"
Invoke-RestMethod "$api/shipments/$($job.shipmentId)/events"
```
