# Verification · 2026-12-12
Node 24.24.0, npm 12.2.3, PostgreSQL 17.12 native Windows, Prisma 6.19.3, Edge via Playwright. Ran scripts/local.ps1 build, test, setup (fresh npm ci with existing local DB binaries), test. Migration 001_ledger succeeded once and was a no-op on rerun. Seed accepted 4 ARC and 3 TIDE records per run. TypeScript and Vite passed. Both runs reported 7/7 Node tests and 1/1 Playwright.
- tests/adapters.test.ts covers offset conversion, unknowns, terminal delivery and tie permutation.
- tests/service.test.ts covers SQL constraints, retained raw inputs, duplicate and conflicting replay, reverse order, simulated interruption, concurrent claim, startup recovery, HTTP validation and retry cap.
- tests/lookup.spec.ts covers receipt, exception warning, manual search, missing record and narrow viewport. Output test-results/lookup.png.
- Initial npm database download stalled. The matching tarball was fetched from registry.npmjs.org and verified against package SHA-512. Initial initdb stdin handling failed. Temporary password file resolved the error. npm also warned about a deprecated transitive glob 11 dependency. No Docker or hosted CI result.
