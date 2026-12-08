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
-- Catatan yang di-hash lalu dikumpulkan ke batch Merkle dan ditulis ke blockchain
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
-- Bukti setoran ke rekening penampungan PPIU. Bayyinah hanya mencatat, tidak memegang uang.
CREATE TABLE IF NOT EXISTS deposits (
  id INTEGER PRIMARY KEY,
  pilgrim_id TEXT NOT NULL REFERENCES pilgrims(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_on TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  record_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
-- Setiap kali file bukti atau setoran dibuka (kebutuhan keamanan PRD)
CREATE TABLE IF NOT EXISTS file_access (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  user_id INTEGER,
  user_label TEXT NOT NULL,
  role TEXT NOT NULL,
  pilgrim_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  ref TEXT NOT NULL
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
  migrate(db)
  return db
}

// Kolom yang ditambahkan setelah versi awal. Database lama ikut diperbarui tanpa kehilangan data.
const COLUMNS = {
  // Kapan peringatan "terlambat" terakhir dikirim; dikosongkan lagi saat bukti diunggah ulang
  proofs: { late_notified_at: 'TEXT' },
  reports: { status: "TEXT NOT NULL DEFAULT 'open'", resolved_at: 'TEXT', resolved_by: 'TEXT', note: 'TEXT' },
}

function migrate(db) {
  for (const [table, cols] of Object.entries(COLUMNS)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name))
    for (const [name, type] of Object.entries(cols)) {
      if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
    }
  }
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
