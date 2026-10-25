import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS ppius (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  license TEXT NOT NULL UNIQUE,
  since INTEGER,
  badge TEXT NOT NULL DEFAULT 'new',
  checked_at TEXT,
  groups_done INTEGER NOT NULL DEFAULT 0,
  pilgrims_verified INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  pic_name TEXT, email TEXT, phone TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('ppiu', 'verifier')),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  totp_secret TEXT NOT NULL,
  ppiu_id TEXT REFERENCES ppius(id),
  display_name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  ppiu_id TEXT NOT NULL REFERENCES ppius(id),
  name_json TEXT NOT NULL,
  depart TEXT NOT NULL,
  return_date TEXT NOT NULL,
  airline TEXT NOT NULL,
  flight TEXT,
  pnr TEXT,
  hotel_makkah TEXT NOT NULL,
  hotel_madinah TEXT NOT NULL,
  nights_json TEXT NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  thresholds_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pilgrims (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  pseudo_id TEXT NOT NULL,
  name TEXT NOT NULL,
  passport_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  group_id TEXT NOT NULL REFERENCES groups(id),
  paid INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS family (
  id INTEGER PRIMARY KEY,
  pilgrim_id TEXT NOT NULL REFERENCES pilgrims(id),
  name TEXT NOT NULL,
  relation_json TEXT NOT NULL,
  phone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS proofs (
  pilgrim_id TEXT NOT NULL REFERENCES pilgrims(id),
  type TEXT NOT NULL CHECK (type IN ('ticket', 'makkah', 'madinah', 'visa')),
  status TEXT NOT NULL CHECK (status IN ('waiting', 'checking', 'verified', 'rejected')),
  ref_json TEXT,
  uploaded_at TEXT,
  checked_at TEXT,
  verifier TEXT,
  reason_json TEXT,
  file_name TEXT,
  file_path TEXT,
  content_hash TEXT,
  record_hash TEXT,
  PRIMARY KEY (pilgrim_id, type)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  pilgrim_id TEXT NOT NULL REFERENCES pilgrims(id),
  at TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  by_label TEXT NOT NULL,
  reason_json TEXT,
  record_hash TEXT NOT NULL
);
-- Catatan yang di-hash lalu dikumpulkan ke batch Merkle dan ditulis ke Arbitrum
CREATE TABLE IF NOT EXISTS records (
  hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  batch_id INTEGER REFERENCES batches(id),
  leaf_index INTEGER
);
CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY,
  root TEXT NOT NULL,
  record_count INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'anchored', 'local', 'failed')),
  chain_id INTEGER,
  chain_batch_id INTEGER,
  tx_hash TEXT,
  block_number INTEGER,
  error TEXT,
  created_at TEXT NOT NULL,
  anchored_at TEXT
);
CREATE TABLE IF NOT EXISTS badge_events (
  id INTEGER PRIMARY KEY,
  ppiu_id TEXT NOT NULL REFERENCES ppius(id),
  at TEXT NOT NULL,
  badge TEXT NOT NULL,
  note_json TEXT NOT NULL,
  record_hash TEXT NOT NULL,
  chain_status TEXT NOT NULL DEFAULT 'pending',
  tx_hash TEXT
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  pilgrim_id TEXT NOT NULL,
  pilgrim_name TEXT NOT NULL,
  proof_type TEXT NOT NULL,
  status TEXT NOT NULL,
  reason_json TEXT,
  by_label TEXT NOT NULL,
  record_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS otps (
  token TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  pilgrim_id TEXT NOT NULL,
  part TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY,
  to_phone TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_records_pending ON records(batch_id) WHERE batch_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_proofs_status ON proofs(status);
CREATE INDEX IF NOT EXISTS idx_events_pilgrim ON events(pilgrim_id);
`

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
  db.exec(SCHEMA)
  return db
}

// Menjalankan fn di dalam satu transaksi
export function tx(db, fn) {
  db.exec('BEGIN')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

export const json = {
  parse: (v) => (v == null ? null : JSON.parse(v)),
  str: (v) => (v == null ? null : JSON.stringify(v)),
}
