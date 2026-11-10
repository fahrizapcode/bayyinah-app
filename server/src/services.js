import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { authenticator } from 'otplib'
import { json, tx } from './db.js'
import { nowStamp } from './config.js'
import { createRecord, pseudonymOf, sha256Hex } from './records.js'
import { PROOF_TYPES, getGroup, getPpiu, recomputeBadge, maskPhone, setBadge } from './domain.js'
import { REJECT_REASONS, STATUS_LABEL, PROOF_LABEL } from '../../src/lib/data.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const contentHashOf = (ref) => sha256Hex(typeof ref === 'string' ? ref : JSON.stringify(ref))

// Satu perubahan status bukti = satu catatan (untuk on-chain) + satu event (untuk linimasa jamaah)
export function recordProofEvent(db, { pilgrimId, groupId, type, status, contentHash, byLabel, reason, at }) {
  const hash = createRecord(db, 'proof', {
    pilgrim: pseudonymOf(pilgrimId), group: groupId, proof: type, status, content: contentHash, by: byLabel,
    reason: reason ? reason.en : null,
  }, at)
  db.prepare('INSERT INTO events (pilgrim_id, at, type, status, by_label, reason_json, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(pilgrimId, at, type, status, byLabel, json.str(reason), hash)
  return hash
}

function notify(db, phone, message) {
  db.prepare('INSERT INTO outbox (to_phone, message, created_at) VALUES (?, ?, ?)').run(phone, message, new Date().toISOString())
  console.info(`[whatsapp] → ${maskPhone(phone)}: ${message}`)
}

function notifyPilgrimAndFamily(db, pilgrimId, message) {
  const p = db.prepare('SELECT phone FROM pilgrims WHERE id = ?').get(pilgrimId)
  notify(db, p.phone, message)
  for (const f of db.prepare('SELECT phone FROM family WHERE pilgrim_id = ?').all(pilgrimId)) notify(db, f.phone, message)
}

/* ---------- PPIU ---------- */

export function createGroup(db, ppiuId, input) {
  const ym = input.depart.slice(2, 4) + input.depart.slice(5, 7)
  let id = 'G-' + ym
  for (let n = 2; db.prepare('SELECT 1 FROM groups WHERE id = ?').get(id); n++) id = `G-${ym}-${n}`

  tx(db, () => {
    db.prepare(`INSERT INTO groups (id, ppiu_id, name_json, depart, return_date, airline, flight, pnr, hotel_makkah, hotel_madinah, nights_json, price, thresholds_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, ppiuId, json.str({ id: input.name, en: input.name }), input.depart, input.return, input.airline, input.flight || '', '',
      input.hotelMakkah, input.hotelMadinah, json.str(input.nights || { makkah: 5, madinah: 3 }), input.price || 0,
      json.str({ ticket: input.thresholds.ticket, makkah: input.thresholds.hotel, madinah: input.thresholds.hotel, visa: 10 })
    )
    input.members.forEach((m, i) => {
      const pid = `${id.toLowerCase()}-${i + 1}`
      const token = 'BYN-' + crypto.randomBytes(2).toString('hex').toUpperCase()
      db.prepare('INSERT INTO pilgrims (id, token, pseudo_id, name, passport_name, phone, group_id, paid) VALUES (?, ?, ?, ?, ?, ?, ?, 0)')
        .run(pid, token, pseudonymOf(pid), m.name, m.name.toUpperCase(), m.phone, id)
      for (const t of PROOF_TYPES) db.prepare("INSERT INTO proofs (pilgrim_id, type, status) VALUES (?, ?, 'waiting')").run(pid, t)
    })
  })
  return getGroup(db, id)
}

export function uploadProof(db, ppiuId, groupId, { type, pilgrimIds, ref, file }) {
  const group = getGroup(db, groupId)
  if (!group || group.ppiuId !== ppiuId) throw new HttpError(404, 'Group not found')
  if (group.completed) throw new HttpError(409, 'This group has already completed its trip')
  const members = new Set(db.prepare('SELECT id FROM pilgrims WHERE group_id = ?').all(groupId).map((r) => r.id))
  const bad = pilgrimIds.filter((id) => !members.has(id))
  if (bad.length) throw new HttpError(400, `Pilgrims not in this group: ${bad.join(', ')}`)

  const at = nowStamp()
  const contentHash = file ? file.sha256 : contentHashOf(ref)
  tx(db, () => {
    for (const pid of pilgrimIds) {
      const hash = recordProofEvent(db, { pilgrimId: pid, groupId, type, status: 'uploaded', contentHash, byLabel: 'PPIU', at })
      db.prepare(`UPDATE proofs SET status = 'checking', ref_json = ?, uploaded_at = ?, checked_at = NULL, verifier = NULL, reason_json = NULL,
        file_name = ?, file_path = ?, content_hash = ?, record_hash = ? WHERE pilgrim_id = ? AND type = ?`)
        .run(json.str(ref), at, file?.originalName || null, file?.path || null, contentHash, hash, pid, type)
    }
  })
  return { updated: pilgrimIds.length, uploadedAt: at }
}

export function sendStatusLink(db, ppiuId, pilgrimId) {
  const p = db.prepare('SELECT p.*, g.ppiu_id FROM pilgrims p JOIN groups g ON g.id = p.group_id WHERE p.id = ?').get(pilgrimId)
  if (!p || p.ppiu_id !== ppiuId) throw new HttpError(404, 'Pilgrim not found')
  const message = `Assalamu'alaikum ${p.name}. Status tiket, hotel, dan visa umrah Anda bisa dicek di bayyinah.id/s/${p.token}. Kode masuk dikirim terpisah.`
  notify(db, p.phone, message)
  return { sent: true, to: maskPhone(p.phone), message }
}

/* ---------- Verifikator ---------- */

export function reviewProof(db, verifier, { pilgrimId, type, ok, reasonIndex }) {
  const row = db.prepare('SELECT p.*, pi.group_id, pi.passport_name FROM proofs p JOIN pilgrims pi ON pi.id = p.pilgrim_id WHERE p.pilgrim_id = ? AND p.type = ?').get(pilgrimId, type)
  if (!row) throw new HttpError(404, 'Proof not found')
  if (row.status !== 'checking') throw new HttpError(409, 'This proof is not waiting for review')
  const reason = ok ? null : REJECT_REASONS[reasonIndex ?? 0]
  if (!ok && !reason) throw new HttpError(400, 'Unknown rejection reason')

  const status = ok ? 'verified' : 'rejected'
  const at = nowStamp()
  const group = getGroup(db, row.group_id)
  const hash = tx(db, () => {
    const h = recordProofEvent(db, { pilgrimId, groupId: row.group_id, type, status, contentHash: row.content_hash, byLabel: verifier.displayName, reason, at })
    db.prepare('UPDATE proofs SET status = ?, checked_at = ?, verifier = ?, reason_json = ?, record_hash = ? WHERE pilgrim_id = ? AND type = ?')
      .run(status, at, verifier.displayName, json.str(reason), h, pilgrimId, type)
    db.prepare('INSERT INTO audit (at, pilgrim_id, pilgrim_name, proof_type, status, reason_json, by_label, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(at, pilgrimId, row.passport_name, type, status, json.str(reason), verifier.displayName, h)
    return h
  })
  recomputeBadge(db, group.ppiuId)

  const label = PROOF_LABEL[type].id
  notifyPilgrimAndFamily(db, pilgrimId, ok
    ? `${label} Anda sudah ${STATUS_LABEL.verified.id.toLowerCase()} oleh Bayyinah.`
    : `${label} Anda ${STATUS_LABEL.rejected.id.toLowerCase()}: ${reason.id}. Travel sedang memperbaikinya.`)
  return { status, hash, at }
}

/* ---------- Jamaah ---------- */

export function addFamily(db, pilgrimId, { name, phone, relation }) {
  db.prepare('INSERT INTO family (pilgrim_id, name, relation_json, phone) VALUES (?, ?, ?, ?)').run(pilgrimId, name, json.str(relation), phone)
}

export function addReport(db, pilgrimId, { part, text }) {
  db.prepare('INSERT INTO reports (pilgrim_id, part, text, created_at) VALUES (?, ?, ?, ?)').run(pilgrimId, part, text, new Date().toISOString())
}

/* ---------- Pendaftaran PPIU ---------- */

/* ---------- Akun staf (PPIU & verifikator) ---------- */

// Membuat akun dengan kata sandi + rahasia TOTP baru. Rahasia dikembalikan sekali untuk didaftarkan ke aplikasi autentikator.
export function createStaffUser(db, { role, email, password, displayName, ppiuId = null }) {
  const mail = email.trim().toLowerCase()
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(mail)) throw new HttpError(409, 'This email is already registered')
  const secret = authenticator.generateSecret()
  db.prepare('INSERT INTO users (role, email, password_hash, totp_secret, ppiu_id, display_name) VALUES (?, ?, ?, ?, ?, ?)')
    .run(role, mail, bcrypt.hashSync(password, 10), secret, ppiuId, displayName)
  return { email: mail, totp: { secret, uri: authenticator.keyuri(mail, 'Bayyinah', secret) } }
}

/* ---------- Pendaftaran PPIU ---------- */

// Travel mendaftar sekaligus membuat akun. Akun baru bisa masuk setelah verifikator menyetujui pendaftarannya.
export function registerPpiu(db, input) {
  if (db.prepare('SELECT 1 FROM ppius WHERE license = ?').get(input.license)) throw new HttpError(409, 'This license number is already registered')
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(input.email.trim().toLowerCase())) throw new HttpError(409, 'This email is already registered')
  let id = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ppiu'
  for (let n = 2; db.prepare('SELECT 1 FROM ppius WHERE id = ?').get(id); n++) id = `${id}-${n}`
  return tx(db, () => {
    db.prepare(`INSERT INTO ppius (id, name, city, license, since, badge, status, pic_name, email, phone, created_at)
      VALUES (?, ?, ?, ?, ?, 'new', 'pending', ?, ?, ?, ?)`).run(id, input.name, input.city, input.license, input.since ?? null, input.picName, input.email.trim().toLowerCase(), input.phone, new Date().toISOString())
    const { totp } = createStaffUser(db, { role: 'ppiu', email: input.email, password: input.password, displayName: input.picName, ppiuId: id })
    return { id, status: 'pending', totp }
  })
}

export function listRegistrations(db) {
  return db.prepare("SELECT * FROM ppius WHERE status = 'pending' ORDER BY created_at").all().map((r) => ({
    id: r.id, name: r.name, city: r.city, license: r.license, since: r.since,
    picName: r.pic_name, email: r.email, phone: r.phone, createdAt: r.created_at,
  }))
}

const APPROVED_NOTE = { id: 'Pendaftaran disetujui, belum ada grup yang selesai berangkat', en: 'Registration approved, no group has completed a trip yet' }

// Verifikator menyetujui atau menolak pendaftaran setelah mencocokkan nomor izin ke daftar resmi
export function reviewRegistration(db, ppiuId, approve) {
  const ppiu = getPpiu(db, ppiuId)
  if (!ppiu) throw new HttpError(404, 'Agency not found')
  if (ppiu.status !== 'pending') throw new HttpError(409, 'This registration has already been reviewed')
  if (!approve) {
    db.prepare("UPDATE ppius SET status = 'rejected' WHERE id = ?").run(ppiuId)
    return { id: ppiuId, status: 'rejected' }
  }
  tx(db, () => {
    db.prepare("UPDATE ppius SET status = 'active' WHERE id = ?").run(ppiuId)
    // Riwayat lencana dimulai dari persetujuan ini dan ikut dicatat on-chain
    setBadge(db, ppiuId, 'new', APPROVED_NOTE)
  })
  return { id: ppiuId, status: 'active' }
}

export { getPpiu }
