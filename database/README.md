# SQLite database layout

Layout of the SQLite `database` directory:

- `database/schema/master.sql` creates `tenants` table in the master database `database/data/master.db`.
- `database/schema/tenant.sql` creates the core product tables for a tenant organizer database: `tournaments`, `categories`, `teams (pairs)`, `athletes`, and `matches` (with `court`, `scheduled time`, `status`, and `set scores` as text).
- For every tenant organizer, a separate database `database/data/tenants/<slug>.db` is created.
- `database/data/` is ignored by `.gitignore`.
