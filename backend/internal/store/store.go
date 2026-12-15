package store

import (
    "database/sql"
    "path/filepath"
)

func CreateMasterDB(dataDir string) (*sql.DB, error) {
    dbPath := filepath.Join(dataDir, "master.db")
    db, err := sql.Open("sqlite3", dbPath)
    if err != nil {
        return nil, err
    }
    _, err = db.Exec("CREATE TABLE IF NOT EXISTS tenants (id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, db_file TEXT NOT NULL, created_at TEXT NOT NULL)")
    return db, err
}

func CreateTenantDB(dataDir string, slug string) (*sql.DB, error) {
    dbPath := filepath.Join(dataDir, "tenants", slug+".db")
    db, err := sql.Open("sqlite3", dbPath)
    if err != nil {
        return nil, err
    }
    _, err = db.Exec("CREATE TABLE IF NOT EXISTS tenants (id TEXT PRIMARY KEY, name TEXT)")
    return db, err
}
