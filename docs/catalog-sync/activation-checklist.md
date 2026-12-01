# Incremental catalog activation checklist — proposal 12

Status: preparation only. No production change is authorized by this file.

The exact SQL drafts were tested on the restored local backup, with 41 songs and 48 artists, plus synthetic PostgreSQL tests. Public and Admin Android upgrade rehearsals passed on the previously tested candidate. Preview used the old server, not the new RPCs. The real API and client delta path still need end-to-end verification.

## Gates before production
- Confirm the actual approved commit and successful CI, including rollback/reinstall.
- Obtain a fresh database backup and verify restoration independently. Do not store credentials, customer data or backup dumps in Git.
- Compare schema, RLS, grants, functions, counts and deterministic song fingerprint with the restored environment. A matching count alone is not proof of matching content.
- Exercise actual HTTP RPCs with anon, authorized admin and denied authenticated accounts in isolation. Test changed and deleted songs, interrupted download, epoch reset, local data preservation and unchanged manifest. Measure digest time, journal growth and lock contention. Do not claim capacity for 50,000 users from a functional test.
- Select a quiet period and obtain explicit approval before applying DDL. Avoid publishing during server verification.

## Apply and verify
Use the two reviewed SQL drafts only. For deployment, a single transaction must contain both bodies (remove exactly their outer BEGIN/COMMIT in the deployment wrapper), a short lock timeout and verification before commit. Fail closed on unexpected existing objects or missing privileges. Use the project's authorized migration procedure and a pinned commit; never replay the synthetic fixtures on production.
Check the public status, initial zero revision and empty journal; verify anon cannot execute admin manifest or write journal/clock, all original policies remain unchanged, and an authorized admin can read the manifest under RLS. Compare song counts and fingerprint immediately before and after, while avoiding concurrent catalog edits. Refresh PostgREST schema cache, then test actual HTTP responses. Preserve existing published apps and their server paths.
Perform a controlled end-to-end test with an explicitly approved test catalog change; verify public delta, unchanged client and admin table reuse, then restore the test change. Monitor API errors, latency and DB locks. Do not publish official releases until all gates pass.

## Recovery
Before deploying new clients, if validation fails, use rollback.draft.sql with ON_ERROR_STOP after confirming both drafts are installed. It drops only the newly introduced sync objects without CASCADE; never deletes original catalog rows. If interrupted or locks time out, rollback the transaction rather than force termination or drop dependencies. Refresh PostgREST; confirm old public/admin reads, catalog fingerprint and access.
After clients are deployed, verify their fallback behavior and cache integrity before using recovery. Reinstallation always creates a new epoch. Restore or replace catalog only through a coordinated maintenance procedure that rotates epoch before resuming sync; never reuse a stale revision or prune tombstones without a floor revision contract. No automatic pruning is implemented.
