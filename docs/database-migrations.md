# Database migration rollout

The container entrypoint runs `prisma migrate deploy` for schema changes that
are safe to apply while both the previous and current application versions run.
Do not put bulk data rewrites or `CREATE INDEX CONCURRENTLY` in migrations that
run during container startup. Run those operations as separately scheduled,
observable database jobs. PostgreSQL does not allow `CREATE INDEX CONCURRENTLY`
inside a transaction; keep such SQL outside Prisma's normal transactional
migration deployment and record its completion before depending on the index.

For a schema change, use three releases:

1. **Expand:** add nullable columns, new tables, or compatible indexes. Keep old
   columns and behavior available so both application versions can run.
2. **Migrate:** deploy code that can read both representations, backfill data
   separately in bounded, restartable batches, verify the backfill, and then
   switch writes and reads to the new representation.
3. **Contract:** after old application instances are retired and the data is
   verified, remove obsolete columns or constraints in a later release.

The existing migration `20261210085549_complete_domain_schema` predates this
rollout procedure: it drops columns and adds required columns without a
backfill. It is retained because applied Prisma migrations must not be edited.
That migration cannot safely bridge the earlier schema to this one for a
rolling deployment. Existing databases must already have completed it before
deploying this application. Future migrations must follow Expand → Migrate →
Contract, and compatibility with a particular old release must be checked
against that release's schema and data before rollout.

Run seed data explicitly with `npm run db:seed`; container startup never seeds
the database.
