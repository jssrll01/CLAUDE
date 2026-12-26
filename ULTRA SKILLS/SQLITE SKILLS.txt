# SQLITE SKILLS
Checked: 2026-12-26.

## Purpose
Use SQLite as a reliable local database for apps, scripts, bots and edge services.

## Scope & Triggers
- **Use when:** .db files, Python sqlite3, node:sqlite, better-sqlite3, Cloudflare D1, browser SQLite (WASM).
- **Do NOT use when:** browser IndexedDB sync (OFFLINE-FIRST DATA), many servers writing to one database (use PostgreSQL).

## 1. Non-Negotiable Guardrails
- Turn on `PRAGMA foreign_keys = ON` for every connection.
- Always use `?` placeholders.
- Never copy a live database with `cp`; use the backup API or `VACUUM INTO`.
- Never put the database file in git or a public web folder.
- Keep it in `~`, not Android shared storage or a network drive.
- Use a current release (3.51.3 or later includes an important WAL fix).

## 2. When It Fits
- Good: single-device apps, small and medium sites, tools, caches, test data.
- Poor: heavy concurrent writes, several hosts sharing one file.
- Only one writer at a time, even in WAL mode.

## 3. Connection Setup
```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA synchronous = NORMAL;
```
NORMAL may lose the last commits on power loss; use FULL for money records.

## 4. Schema
```sql
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) > 0),
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  due_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX IF NOT EXISTS idx_tasks_open ON tasks(due_at) WHERE done = 0;
```
- Use STRICT tables; otherwise types are loosely enforced.
- Money as INTEGER. Dates as UTC ISO text or Unix integers, one style only.

## 5. Python Pattern
```python
import sqlite3
from contextlib import closing

def connect(path):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.execute("PRAGMA journal_mode = WAL")
    return db

with closing(connect("app.db")) as db:
    with db:
        db.execute("INSERT INTO tasks(title) VALUES (?)", ("Buy rice",))
```
`with db` commits or rolls back; it does not close.

## 6. Migrations
- Track with `PRAGMA user_version`.
- Apply numbered steps in one transaction each, after a backup.
- ALTER TABLE is limited. Rebuild: create new table, copy, drop old, rename; handle foreign keys, indexes, triggers and views, then run `PRAGMA foreign_key_check`.

## 7. Performance
- Wrap bulk inserts in one transaction.
- Inspect with `EXPLAIN QUERY PLAN`.
- Full-text search: FTS5 virtual table with sync triggers.
- JSON functions are built in.
- Upsert and RETURNING are supported.
- Run `PRAGMA optimize` before closing long-lived connections.
- Start write transactions with `BEGIN IMMEDIATE` to avoid late "database is locked".

## 8. Cloudflare D1
- Bind in wrangler config; use `env.DB.prepare(sql).bind(a,b).all()`.
- `env.DB.batch([...])` runs statements as one transaction.
- Migrations: `wrangler d1 migrations`. Check `--local` vs `--remote`.
- Wrangler may not run on Alpine/Android; deploy through GitHub Actions if it fails.

## 9. Backup and Repair
```sh
python3 - <<'PY'
import os, sqlite3
if not os.path.isfile('app.db'):
    print('ABORT: app.db not found')
else:
    a, b = sqlite3.connect('app.db'), sqlite3.connect('backup.db')
    a.backup(b)
    print(b.execute('PRAGMA integrity_check').fetchone()[0])
    b.close(); a.close()
PY
```
Alpine CLI: `apk add sqlite`.

## 10. Verification Checklist
- integrity_check returns ok; foreign_key_check returns nothing.
- Backup opens and row counts match.
- Two processes can read and write without crashing.

## 11. Advanced Patterns

### Migration runner
```python
MIGRATIONS = [
    "CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL) STRICT",
    "ALTER TABLE users ADD COLUMN email TEXT",
]

def migrate(db):
    db.isolation_level = None
    version = db.execute("PRAGMA user_version").fetchone()[0]
    for n, sql in enumerate(MIGRATIONS[version:], start=version + 1):
        db.execute("BEGIN IMMEDIATE")
        try:
            db.execute(sql)
            db.execute(f"PRAGMA user_version = {int(n)}")
            db.execute("COMMIT")
        except Exception:
            db.execute("ROLLBACK")
            raise
```
Run it once at startup from one process.

### Search
```sql
CREATE VIRTUAL TABLE notes_fts USING fts5(body, content='notes', content_rowid='id');
CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
  INSERT INTO notes_fts(rowid, body) VALUES (new.id, new.body);
END;
CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
  INSERT INTO notes_fts(notes_fts, rowid, body) VALUES('delete', old.id, old.body);
END;
CREATE TRIGGER notes_au AFTER UPDATE ON notes BEGIN
  INSERT INTO notes_fts(notes_fts, rowid, body) VALUES('delete', old.id, old.body);
  INSERT INTO notes_fts(rowid, body) VALUES (new.id, new.body);
END;
```
Backfill existing rows with `INSERT INTO notes_fts(notes_fts) VALUES('rebuild');`.

### Async apps and bots
- Do not block the event loop; use a worker thread or an async wrapper.
- Funnel writes through one queue.

### Import and export
- Validate rows first, then insert with `executemany` in one transaction.
- Bind values from files; never build SQL from them.

## Gotchas
- **database is locked:** long transaction → shorten it and set busy_timeout.
- **Cascade ignored:** foreign keys off on that connection.
- **Lost data after copy:** recent commits were in the -wal file.
- **Ephemeral hosting:** file disappears on redeploy → use persistent disk or a hosted database.
