import { keccak256, toUtf8Bytes } from 'ethers'
import { json } from './db.js'
import { today, nowStamp } from './config.js'
import { createRecord } from './records.js'
import { PROOF_TYPES } from '../../src/lib/data.js'

export { PROOF_TYPES }

const DAY = 86400000
export const daysBetween = (fromIso, toIso) => Math.round((new Date(toIso.slice(0, 10)) - new Date(fromIso.slice(0, 10))) / DAY)
export function addDays(iso, n) {
  const d = new Date(iso.slice(0, 10))
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export const deadlineOf = (group, type) => addDays(group.depart, -group.thresholds[type])

// Bukti yang belum ada atau ditolak setelah batas waktunya lewat dianggap "Terlambat"
export function effectiveStatus(proof, group, type) {
  if ((proof.status === 'waiting' || proof.status === 'rejected') && !group.completed) {
    if (daysBetween(today(), deadlineOf(group, type)) < 0) return 'late'
  }
  return proof.status
}

export const BADGE_CODE = { new: 1, verified: 2, attention: 3, revoked: 4 }
export const ppiuChainId = (license) => keccak256(toUtf8Bytes(license))

// Membandingkan lencana di aplikasi dengan yang tersimpan di kontrak.
// 'pending': perubahan terakhir belum dikirim lewat setBadge; 'mismatch': beda tanpa ada yang menunggu.
export function compareChainBadge(appBadge, onchainCode, pendingCount) {
  if (pendingCount > 0) return 'pending'
  return onchainCode === BADGE_CODE[appBadge] ? 'match' : 'mismatch'
}
export const BADGE_BY_CODE = Object.fromEntries(Object.entries(BADGE_CODE).map(([k, v]) => [v, k]))

/* ---------- Pembacaan & bentuk data untuk API ---------- */

export function groupFromRow(r) {
  return {
    id: r.id, ppiuId: r.ppiu_id, name: json.parse(r.name_json),
    depart: r.depart, return: r.return_date, airline: r.airline, flight: r.flight, pnr: r.pnr,
    hotelMakkah: r.hotel_makkah, hotelMadinah: r.hotel_madinah,
    // Grup dianggap selesai begitu tanggal pulangnya lewat
    nights: json.parse(r.nights_json), price: r.price, completed: r.return_date < today(),
    thresholds: json.parse(r.thresholds_json),
  }
}

// Grup yang belum pulang, untuk aturan lencana dan halaman publik
export const activeGroupsOf = (db, ppiuId) =>
  db.prepare('SELECT * FROM groups WHERE ppiu_id = ? AND return_date >= ? ORDER BY depart').all(ppiuId, today()).map(groupFromRow)

// Grup dihitung "selesai" bila sudah pulang, punya jamaah, dan semua bukti setiap jamaahnya terverifikasi.
// Grup kosong atau grup yang pulang dengan bukti belum lengkap tidak menambah riwayat travel.
const CLEAN_DONE_GROUPS = `SELECT COUNT(*) AS n FROM groups g WHERE g.ppiu_id = ? AND g.return_date < ?
  AND EXISTS (SELECT 1 FROM pilgrims p WHERE p.group_id = g.id)
  AND NOT EXISTS (SELECT 1 FROM pilgrims p WHERE p.group_id = g.id
    AND (SELECT COUNT(*) FROM proofs pr WHERE pr.pilgrim_id = p.id AND pr.status = 'verified') < ?)`

// Statistik publik travel, dihitung dari data grup dan bukti (bukan angka yang diketik)
function ppiuStats(db, ppiuId) {
  const groupsDone = db.prepare(CLEAN_DONE_GROUPS).get(ppiuId, today(), PROOF_TYPES.length).n
  const pilgrimsVerified = db.prepare(`SELECT COUNT(*) AS n FROM pilgrims p JOIN groups g ON g.id = p.group_id
    WHERE g.ppiu_id = ? AND (SELECT COUNT(*) FROM proofs pr WHERE pr.pilgrim_id = p.id AND pr.status = 'verified') = ?`).get(ppiuId, PROOF_TYPES.length).n
  return { groupsDone, pilgrimsVerified }
}

export function ppiuFromRow(db, r) {
  return {
    id: r.id, name: r.name, city: r.city, license: r.license, since: r.since, badge: r.badge,
    checkedAt: r.checked_at, status: r.status, ...ppiuStats(db, r.id),
  }
}

export const maskPhone = (p) => (p.length > 8 ? p.slice(0, 4) + '****' + p.slice(-4) : p)

export function pilgrimFromRow(db, r, { fullPhone = false } = {}) {
  const proofs = {}
  for (const p of db.prepare('SELECT * FROM proofs WHERE pilgrim_id = ?').all(r.id)) {
    proofs[p.type] = {
      status: p.status, ref: json.parse(p.ref_json), uploadedAt: p.uploaded_at, checkedAt: p.checked_at,
      verifier: p.verifier, hash: p.record_hash, reason: json.parse(p.reason_json), fileName: p.file_name,
    }
  }
  const events = db.prepare('SELECT * FROM events WHERE id IN (SELECT MIN(id) FROM events WHERE pilgrim_id = ? GROUP BY record_hash) ORDER BY at, id').all(r.id).map((e) => ({
    at: e.at, type: e.type, status: e.status, by: e.by_label, reason: json.parse(e.reason_json), hash: e.record_hash,
  }))
  const family = db.prepare('SELECT * FROM family WHERE pilgrim_id = ? ORDER BY id').all(r.id).map((f) => ({
    name: f.name, relation: json.parse(f.relation_json), phone: maskPhone(f.phone),
  }))
  const deposits = db.prepare('SELECT * FROM deposits WHERE pilgrim_id = ? ORDER BY paid_on, id').all(r.id).map((d) => ({
    id: d.id, amount: d.amount, paidOn: d.paid_on, fileName: d.file_name, hash: d.record_hash, at: d.created_at,
  }))
  return {
    id: r.id, token: r.token, name: r.name, passportName: r.passport_name,
    phone: fullPhone ? r.phone : maskPhone(r.phone), groupId: r.group_id, paid: r.paid, deposits, family, proofs, events,
  }
}

export const getGroup = (db, id) => {
  const r = db.prepare('SELECT * FROM groups WHERE id = ?').get(id)
  return r ? groupFromRow(r) : null
}
export const getPpiu = (db, id) => {
  const r = db.prepare('SELECT * FROM ppius WHERE id = ?').get(id)
  return r ? ppiuFromRow(db, r) : null
}
export const membersOf = (db, groupId, opts) =>
  db.prepare('SELECT * FROM pilgrims WHERE group_id = ? ORDER BY rowid').all(groupId).map((r) => pilgrimFromRow(db, r, opts))

/* ---------- Lencana PPIU ---------- */

const BADGE_NOTE = {
  verified: { id: 'Ada grup dengan semua bukti terverifikasi dan tidak ada bukti terlambat', en: 'A group has every proof verified and no proof is overdue' },
  attention: { id: 'Ada bukti yang melewati batas waktu', en: 'Some proof is past its deadline' },
  new: { id: 'Belum ada grup dengan semua bukti terverifikasi', en: 'No group has every proof verified yet' },
}

// Grup yang punya jamaah dan keempat bukti setiap jamaahnya sudah terverifikasi (tanpa menunggu berangkat/pulang)
const COMPLETE_GROUPS = `SELECT COUNT(*) AS n FROM groups g WHERE g.ppiu_id = ?
  AND EXISTS (SELECT 1 FROM pilgrims p WHERE p.group_id = g.id)
  AND NOT EXISTS (SELECT 1 FROM pilgrims p WHERE p.group_id = g.id
    AND (SELECT COUNT(*) FROM proofs pr WHERE pr.pilgrim_id = p.id AND pr.status = 'verified') < ?)`

// Menghitung ulang lencana dari aturan publik. Lencana "Dicabut" hanya berubah lewat keputusan manual.
export function recomputeBadge(db, ppiuId) {
  const ppiu = getPpiu(db, ppiuId)
  if (!ppiu || ppiu.badge === 'revoked' || ppiu.status !== 'active') return ppiu?.badge
  // Terlambat dicek di grup yang belum pulang; terverifikasi cukup satu grup dengan bukti lengkap
  const groups = activeGroupsOf(db, ppiuId)
  let late = false
  for (const g of groups) {
    for (const m of membersOf(db, g.id)) {
      if (PROOF_TYPES.some((t) => effectiveStatus(m.proofs[t], g, t) === 'late')) late = true
    }
  }
  const complete = db.prepare(COMPLETE_GROUPS).get(ppiuId, PROOF_TYPES.length).n
  const next = late ? 'attention' : complete > 0 ? 'verified' : 'new'
  if (next !== ppiu.badge) setBadge(db, ppiuId, next, BADGE_NOTE[next])
  else db.prepare('UPDATE ppius SET checked_at = ? WHERE id = ?').run(today(), ppiuId)
  return next
}

export function setBadge(db, ppiuId, badge, note, at = nowStamp()) {
  const ppiu = getPpiu(db, ppiuId)
  const hash = createRecord(db, 'badge', { ppiu: ppiuChainId(ppiu.license), badge, note: note.en }, at)
  db.prepare('UPDATE ppius SET badge = ?, checked_at = ? WHERE id = ?').run(badge, at.slice(0, 10), ppiuId)
  db.prepare('INSERT INTO badge_events (ppiu_id, at, badge, note_json, record_hash) VALUES (?, ?, ?, ?, ?)').run(ppiuId, at, badge, json.str(note), hash)
  return hash
}
