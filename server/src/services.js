import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { authenticator } from 'otplib'
import { json, tx } from './db.js'
import { nowStamp, today } from './config.js'
import { createRecord, pseudonymOf, sha256Hex } from './records.js'
import { PROOF_TYPES, effectiveStatus, getGroup, getPpiu, groupFromRow, membersOf, recomputeBadge, maskPhone, setBadge } from './domain.js'
import { REJECT_REASONS, REVOKE_REASONS, STATUS_LABEL, PROOF_LABEL } from '../../src/lib/data.js'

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
  // Catatan yang sama persis (mis. unggahan ganda dalam menit yang sama) tidak dimunculkan dua kali di linimasa
  if (db.prepare('SELECT 1 FROM events WHERE pilgrim_id = ? AND record_hash = ?').get(pilgrimId, hash)) return hash
  db.prepare('INSERT INTO events (pilgrim_id, at, type, status, by_label, reason_json, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(pilgrimId, at, type, status, byLabel, json.str(reason), hash)
  return hash
}

export function notify(db, phone, message) {
  db.prepare('INSERT INTO outbox (to_phone, message, created_at) VALUES (?, ?, ?)').run(phone, message, new Date().toISOString())
  console.info(`[whatsapp] → ${maskPhone(phone)}: ${message}`)
}

export function notifyPilgrimAndFamily(db, pilgrimId, message) {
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
      input.hotelMakkah, input.hotelMadinah, json.str(input.nights), input.price,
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
  // Grup baru bisa langsung punya bukti terlambat bila tanggal berangkatnya dekat
  recomputeBadge(db, ppiuId)
  return getGroup(db, id)
}

export function uploadProof(db, ppiuId, groupId, { type, pilgrimIds, ref, file }) {
  const group = getGroup(db, groupId)
  if (!group || group.ppiuId !== ppiuId) throw new HttpError(404, 'Group not found')
  if (group.completed) throw new HttpError(409, 'This group has already completed its trip')
  const members = new Set(db.prepare('SELECT id FROM pilgrims WHERE group_id = ?').all(groupId).map((r) => r.id))
  const bad = pilgrimIds.filter((id) => !members.has(id))
  if (bad.length) throw new HttpError(400, `Pilgrims not in this group: ${bad.join(', ')}`)
  // Bukti yang sudah terverifikasi dikunci: travel tidak bisa menggantinya diam-diam setelah dicek
  const locked = pilgrimIds.map((id) => db.prepare(`SELECT pi.name FROM proofs p JOIN pilgrims pi ON pi.id = p.pilgrim_id
    WHERE p.pilgrim_id = ? AND p.type = ? AND p.status = 'verified'`).get(id, type)).filter(Boolean)
  if (locked.length) throw new HttpError(409, `This proof is already verified and can no longer be replaced: ${locked.map((r) => r.name).join(', ')}`)

  const at = nowStamp()
  const contentHash = file ? file.sha256 : contentHashOf(ref)
  tx(db, () => {
    for (const pid of pilgrimIds) {
      const hash = recordProofEvent(db, { pilgrimId: pid, groupId, type, status: 'uploaded', contentHash, byLabel: 'PPIU', at })
      db.prepare(`UPDATE proofs SET status = 'checking', ref_json = ?, uploaded_at = ?, checked_at = NULL, verifier = NULL, reason_json = NULL,
        file_name = ?, file_path = ?, content_hash = ?, record_hash = ?, late_notified_at = NULL WHERE pilgrim_id = ? AND type = ?`)
        .run(json.str(ref), at, file?.originalName || null, file?.path || null, contentHash, hash, pid, type)
    }
  })
  recomputeBadge(db, ppiuId)
  return { updated: pilgrimIds.length, uploadedAt: at }
}

export function sendStatusLink(db, ppiuId, pilgrimId) {
  const p = db.prepare('SELECT p.*, g.ppiu_id FROM pilgrims p JOIN groups g ON g.id = p.group_id WHERE p.id = ?').get(pilgrimId)
  if (!p || p.ppiu_id !== ppiuId) throw new HttpError(404, 'Pilgrim not found')
  const message = `Assalamu'alaikum ${p.name}. Status tiket, hotel, dan visa umrah Anda bisa dicek di bayyinah.id/s/${p.token}. Kode masuk dikirim terpisah.`
  notify(db, p.phone, message)
  return { sent: true, to: maskPhone(p.phone), message }
}

const rupiah = (n) => 'Rp' + Number(n).toLocaleString('id-ID')

// PPIU mencatat satu setoran jamaah ke rekening penampungan, dengan bukti transfer/kuitansi.
// Bayyinah tidak menerima uangnya; hanya hash bukti dan jumlahnya yang dicatat.
export function addDeposit(db, ppiuId, pilgrimId, { amount, paidOn, file }) {
  const p = db.prepare('SELECT p.*, g.ppiu_id, g.price, g.return_date FROM pilgrims p JOIN groups g ON g.id = p.group_id WHERE p.id = ?').get(pilgrimId)
  if (!p || p.ppiu_id !== ppiuId) throw new HttpError(404, 'Pilgrim not found')
  if (p.price > 0 && p.paid + amount > p.price) {
    throw new HttpError(400, `Total deposits would exceed the package price (${rupiah(p.price)}). Already recorded: ${rupiah(p.paid)}`)
  }
  const at = nowStamp()
  const out = tx(db, () => {
    const hash = createRecord(db, 'deposit', { pilgrim: pseudonymOf(pilgrimId), group: p.group_id, amount, paidOn, content: file.sha256 }, at)
    const id = Number(db.prepare(`INSERT INTO deposits (pilgrim_id, amount, paid_on, file_name, file_path, content_hash, record_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(pilgrimId, amount, paidOn, file.originalName, file.path, file.sha256, hash, at).lastInsertRowid)
    db.prepare('UPDATE pilgrims SET paid = paid + ? WHERE id = ?').run(amount, pilgrimId)
    return { id, hash, paid: p.paid + amount, price: p.price }
  })
  notifyPilgrimAndFamily(db, pilgrimId, `Setoran ${rupiah(amount)} tanggal ${paidOn} sudah dicatat. Total setoran Anda ${rupiah(out.paid)}${out.price ? ` dari ${rupiah(out.price)}` : ''}.`)
  return out
}

/* ---------- Peringatan batas waktu ---------- */

// Mencari bukti yang batas waktunya sudah lewat tapi belum ada (atau ditolak), lalu:
// mencatat status "terlambat" (ikut batch on-chain), mengabari jamaah + keluarga + PPIU, dan menghitung ulang lencana.
// Setiap bukti hanya diperingatkan sekali sampai PPIU mengunggah ulang.
export function checkDeadlines(db) {
  const at = nowStamp()
  const groups = db.prepare('SELECT * FROM groups WHERE return_date >= ?').all(today()).map(groupFromRow)
  const touched = new Set()
  let warned = 0
  for (const g of groups) {
    const lateTypes = new Set()
    for (const m of membersOf(db, g.id)) {
      for (const type of PROOF_TYPES) {
        if (effectiveStatus(m.proofs[type], g, type) !== 'late') continue
        const row = db.prepare('SELECT late_notified_at FROM proofs WHERE pilgrim_id = ? AND type = ?').get(m.id, type)
        if (row.late_notified_at) continue
        tx(db, () => {
          recordProofEvent(db, { pilgrimId: m.id, groupId: g.id, type, status: 'late', contentHash: null, byLabel: 'Bayyinah', at })
          db.prepare('UPDATE proofs SET late_notified_at = ? WHERE pilgrim_id = ? AND type = ?').run(at, m.id, type)
        })
        notifyPilgrimAndFamily(db, m.id,
          `Peringatan Bayyinah: ${PROOF_LABEL[type].id} untuk ${m.name} belum ada sampai batas waktunya (H-${g.thresholds[type]}, keberangkatan ${g.depart}). Tanyakan langsung ke travel Anda.`)
        lateTypes.add(type)
        warned++
      }
    }
    if (lateTypes.size) {
      touched.add(g.ppiuId)
      const ppiu = db.prepare('SELECT phone FROM ppius WHERE id = ?').get(g.ppiuId)
      if (ppiu?.phone) {
        const labels = [...lateTypes].map((t) => PROOF_LABEL[t].id).join(', ')
        notify(db, ppiu.phone, `Bayyinah: grup ${g.id} melewati batas waktu untuk ${labels}. Jamaah dan keluarganya sudah diberi tahu. Unggah buktinya secepatnya agar lencana kembali.`)
      }
    }
  }
  // Semua travel aktif ikut dihitung ulang, termasuk yang grupnya baru saja pulang
  for (const { id } of db.prepare("SELECT id FROM ppius WHERE status = 'active'").all()) recomputeBadge(db, id)
  return { warned, ppius: touched.size }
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

// Laporan jamaah untuk konsol verifikator: yang masih terbuka dulu, lalu yang terakhir ditutup
export function listReports(db) {
  return db.prepare(`SELECT r.*, p.name AS pilgrim_name, p.passport_name, p.token, p.group_id, g.ppiu_id, pp.name AS ppiu_name
    FROM reports r JOIN pilgrims p ON p.id = r.pilgrim_id JOIN groups g ON g.id = p.group_id JOIN ppius pp ON pp.id = g.ppiu_id
    ORDER BY r.status = 'open' DESC, CASE WHEN r.status = 'open' THEN r.created_at END ASC, r.resolved_at DESC
    LIMIT 100`).all().map((r) => ({
    id: r.id, pilgrimId: r.pilgrim_id, pilgrimName: r.passport_name, token: r.token, groupId: r.group_id,
    ppiuId: r.ppiu_id, ppiuName: r.ppiu_name, part: r.part, text: r.text, createdAt: r.created_at,
    status: r.status, resolvedAt: r.resolved_at, resolvedBy: r.resolved_by, note: r.note,
  }))
}

export function resolveReport(db, verifier, id, { status, note }) {
  const r = db.prepare('SELECT * FROM reports WHERE id = ?').get(id)
  if (!r) throw new HttpError(404, 'Report not found')
  if (r.status !== 'open') throw new HttpError(409, 'This report has already been handled')
  db.prepare('UPDATE reports SET status = ?, resolved_at = ?, resolved_by = ?, note = ? WHERE id = ?')
    .run(status, new Date().toISOString(), verifier.displayName, note || null, id)
  const p = db.prepare('SELECT phone FROM pilgrims WHERE id = ?').get(r.pilgrim_id)
  notify(db, p.phone, status === 'resolved'
    ? `Laporan Anda ke Bayyinah sudah ditindaklanjuti.${note ? ' ' + note : ''}`
    : `Laporan Anda ke Bayyinah sudah dicek dan datanya sesuai sumber.${note ? ' ' + note : ''}`)
  return { id, status }
}

/* ---------- Pencabutan lencana ---------- */

// Keputusan manual verifikator. Lencana "Dicabut" tidak pernah dihitung ulang otomatis,
// dan perubahannya ikut dikirim ke chain lewat setBadge seperti lencana lain.
export function revokeBadge(db, verifier, ppiuId, { reason, detail }) {
  const ppiu = getPpiu(db, ppiuId)
  if (!ppiu || ppiu.status !== 'active') throw new HttpError(404, 'Agency not found')
  if (ppiu.badge === 'revoked') throw new HttpError(409, 'This agency badge is already revoked')
  const base = REVOKE_REASONS[reason]
  const extra = detail?.trim()
  const note = { id: extra ? `${base.id}. ${extra}` : base.id, en: extra ? `${base.en}. ${extra}` : base.en }
  const hash = setBadge(db, ppiu.id, 'revoked', note)
  console.info(`[badge] ${ppiu.id} revoked by ${verifier.displayName}: ${reason}`)
  return { id: ppiu.id, badge: 'revoked', hash }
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

const APPROVED_NOTE = { id: 'Pendaftaran disetujui, belum ada grup dengan semua bukti terverifikasi', en: 'Registration approved, no group has every proof verified yet' }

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
