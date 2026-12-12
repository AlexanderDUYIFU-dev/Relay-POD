# Technical interview guide
**Why PostgreSQL?** An event insert and a job cursor advance are one transaction. A foreign key rejects missing shipments. A unique key rejects duplicated events even between requests.

**Why keep duplicates in raw storage?** Two accepted imports can yield eight raw observations and four business events. The first event keeps the rawId. A changed payload under the same identity fails when normalized fields differ.

**What if a delayed scan arrives after delivery?** Compare UTC instants, then explicit state rank, then source ID. A known delivery dominates later non-delivery events, which trigger warnings. No correction protocol exists yet.

**What survives a crash?** Committed rows and cursor survive. A single server reclaims interrupted jobs on boot. The suite injects a row failure and constructs an interrupted status. A power-loss or multi-node test would need additional work.

**What exactly was signed?** Only a synthetic receipt reference and time. There is no cryptographic proof or real recipient data.
