# Admin catalog: separate conditional synchronization

Admin contains private drafts, contact messages and permission-dependent rows, plus composite keys and content_key. Never use public journal keys or public payloads to populate the authenticated cache.

First optimize at the table level, not row level: a small, authenticated manifest per owner returns a permission-scope fingerprint and per-table digest/count of currently visible records, computed from a consistent PostgreSQL snapshot under caller RLS. Use fixed table references, deterministic primary-key ordering, SHA-256, no privileged bypass, no public grants. A stable manifest before and after fetch validates the entire window. Access and session owner are checked before reads and immediately before returning the proposed cache. A changed scope invalidates all reuse. The pure planner added here has no storage or network side effects.

Remaining work: SQL manifest and role-specific authorization tests; persist manifest together with catalog in the owner's SQLite transaction; invalidate it for any cacheList or direct local catalog rewrite; ensure session changes cannot expose an old cached account; ensure old clients still work. Verify exact table policies and composite identities before SQL. No server changes yet. Server-side digest scans can cost CPU; measure under representative admin load, do not poll aggressively. Only use optimization for Admin if measured benefit justifies it. Public app remains per-record incremental.

The existing drafts and push path must stay unchanged, including optimistic conflict detection and failure preservation. Never overwrite drafts during pull. No production deployment without tests and approval.
