# PostgreSQL execution plans

Plans are captured from the locally configured PostgreSQL database with `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)`. The queries are read-only SELECT statements using IDs from Track 1 seed metadata. They represent application access paths; exact SQL emitted by Prisma is not logged. No index changes are made without measured evidence.
