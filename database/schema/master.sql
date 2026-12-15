CREATE TABLE tenants (
    id INTEGER PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    db_file TEXT NOT NULL,
    created_at TEXT NOT NULL
);
