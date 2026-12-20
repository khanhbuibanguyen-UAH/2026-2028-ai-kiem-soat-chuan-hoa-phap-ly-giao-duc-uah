"use strict";
/* Cơ sở dữ liệu SQLite (node:sqlite có sẵn trong Node.js 22.13+), migration theo PRAGMA user_version */
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const MIGRATIONS = [
  /* v1: lược đồ ban đầu */
  `
  CREATE TABLE users(
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    org TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL CHECK(role IN ('admin','pm','lead','qaqc','owner')),
    discipline TEXT NOT NULL DEFAULT '',
    pass_hash TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_login TEXT
  );
  CREATE TABLE sessions(
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    ip TEXT NOT NULL DEFAULT '',
    ua TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE projects(
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    client TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL DEFAULT '',
    scope TEXT NOT NULL DEFAULT '',
    contract_form TEXT NOT NULL DEFAULT '',
    contract_value REAL NOT NULL DEFAULT 0,
    start_date TEXT NOT NULL DEFAULT '',
    end_date TEXT NOT NULL DEFAULT '',
    phase TEXT NOT NULL DEFAULT 'P0',
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','paused','done')),
    description TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE project_members(
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_role TEXT NOT NULL CHECK(project_role IN ('pm','lead','qaqc','owner')),
    discipline TEXT NOT NULL DEFAULT '',
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY(project_id, user_id)
  );
  CREATE TABLE folders(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
    code TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    discipline TEXT NOT NULL DEFAULT '',
    up TEXT NOT NULL DEFAULT '*',
    icon TEXT NOT NULL DEFAULT '',
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX folders_project ON folders(project_id);
  CREATE TABLE files(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    folder_id INTEGER NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    rel_path TEXT NOT NULL DEFAULT '',
    ext TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'other',
    mime TEXT NOT NULL DEFAULT '',
    size INTEGER NOT NULL DEFAULT 0,
    sha256 TEXT NOT NULL DEFAULT '',
    storage TEXT NOT NULL,
    discipline TEXT NOT NULL DEFAULT '',
    revision TEXT NOT NULL DEFAULT '',
    cde_status TEXT NOT NULL DEFAULT 'wip' CHECK(cde_status IN ('wip','shared','published','archived')),
    supersedes_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
    meta_json TEXT NOT NULL DEFAULT '{}',
    note TEXT NOT NULL DEFAULT '',
    uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX files_project ON files(project_id);
  CREATE INDEX files_folder ON files(folder_id);
  CREATE INDEX files_sha ON files(project_id, sha256);
  CREATE TABLE issues(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('clash','rfi','ncr','change')),
    err TEXT NOT NULL DEFAULT '',
    disc_a TEXT NOT NULL DEFAULT '',
    disc_b TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    severity TEXT NOT NULL DEFAULT 'medium' CHECK(severity IN ('low','medium','high','critical')),
    phase TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','progress','review','closed')),
    assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    due_date TEXT NOT NULL DEFAULT '',
    boq_vnd REAL NOT NULL DEFAULT 0,
    delay_days REAL NOT NULL DEFAULT 0,
    fidic TEXT NOT NULL DEFAULT '',
    calc_json TEXT NOT NULL DEFAULT '',
    file_ids TEXT NOT NULL DEFAULT '[]',
    resolution TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at TEXT,
    UNIQUE(project_id, code)
  );
  CREATE INDEX issues_project ON issues(project_id, status);
  CREATE TABLE comments(
    id INTEGER PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX comments_issue ON comments(issue_id);
  CREATE TABLE checklist_items(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    phase TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'gate' CHECK(kind IN ('gate','itp','handover')),
    grp TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL,
    errs TEXT NOT NULL DEFAULT '',
    folder_code TEXT NOT NULL DEFAULT '',
    required INTEGER NOT NULL DEFAULT 1,
    done INTEGER NOT NULL DEFAULT 0,
    done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    done_at TEXT,
    evidence_file_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    sort INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX checklist_project ON checklist_items(project_id, kind, phase);
  CREATE TABLE acceptances(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    phase TEXT NOT NULL DEFAULT '',
    item TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL DEFAULT '',
    result TEXT NOT NULL DEFAULT 'pass' CHECK(result IN ('pass','conditional','fail')),
    participants TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    file_id INTEGER REFERENCES files(id) ON DELETE SET NULL,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX acceptances_project ON acceptances(project_id);
  CREATE TABLE phase_log(
    id INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    from_phase TEXT NOT NULL,
    to_phase TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL DEFAULT '',
    forced INTEGER NOT NULL DEFAULT 0,
    missing TEXT NOT NULL DEFAULT '[]',
    at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE audit_log(
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    target TEXT NOT NULL DEFAULT '',
    detail TEXT NOT NULL DEFAULT '',
    at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX audit_project ON audit_log(project_id, id);
  `
];

function migrate(db) {
  const cur = db.prepare("PRAGMA user_version").get().user_version;
  for (let v = cur; v < MIGRATIONS.length; v++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

function openDb(file) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  migrate(db);
  return db;
}

/* Chạy một hàm trong giao dịch */
function tx(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    try { db.exec("ROLLBACK"); } catch { /* đã rollback */ }
    throw e;
  }
}

module.exports = { openDb, tx, MIGRATIONS };
