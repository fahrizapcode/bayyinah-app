import bcrypt from 'bcryptjs'
import { json, tx } from './db.js'
import { pseudonymOf, sha256Hex } from './records.js'
import { recordProofEvent } from './services.js'
import { PROOF_TYPES, ppiuChainId } from './domain.js'
import { createRecord } from './records.js'
import { ppius, groups, pilgrims, badgeHistory } from '../../src/lib/data.js'

// Akun contoh. Rahasia TOTP tetap supaya kode 2FA bisa dibuat di aplikasi autentikator.
export const DEMO_USERS = [
  { role: 'ppiu', email: 'admin@alhijrah-wisata.co.id', password: 'contoh-demo', totp: 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD', ppiuId: 'al-hijrah', displayName: 'Admin Al-Hijrah' },
  { role: 'verifier', email: 'verifikator@bayyinah.id', password: 'contoh-demo', totp: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', ppiuId: null, displayName: 'Verifikator #03' },
]

export function isEmpty(db) {
  return db.prepare('SELECT COUNT(*) AS n FROM ppius').get().n === 0
}

export function seed(db) {
  tx(db, () => {
    for (const p of ppius) {
      db.prepare(`INSERT INTO ppius (id, name, city, license, since, badge, checked_at, groups_done, pilgrims_verified, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`).run(p.id, p.name, p.city, p.license, p.since, p.badge, p.checkedAt, p.groupsDone, p.pilgrimsVerified, p.checkedAt)
    }
    for (const u of DEMO_USERS) {
      db.prepare('INSERT INTO users (role, email, password_hash, totp_secret, ppiu_id, display_name) VALUES (?, ?, ?, ?, ?, ?)')
        .run(u.role, u.email, bcrypt.hashSync(u.password, 10), u.totp, u.ppiuId, u.displayName)
    }
    for (const g of groups) {
      db.prepare(`INSERT INTO groups (id, ppiu_id, name_json, depart, return_date, airline, flight, pnr, hotel_makkah, hotel_madinah, nights_json, price, completed, thresholds_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        g.id, g.ppiuId, json.str(g.name), g.depart, g.return, g.airline, g.flight, g.pnr, g.hotelMakkah, g.hotelMadinah,
        json.str(g.nights), g.price, g.completed ? 1 : 0, json.str(g.thresholds))
    }
    for (const p of pilgrims) {
      db.prepare('INSERT INTO pilgrims (id, token, pseudo_id, name, passport_name, phone, group_id, paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(p.id, p.token, pseudonymOf(p.id), p.name, p.passportName, p.phone, p.groupId, p.paid)
      for (const f of p.family) {
        // Nomor keluarga di data contoh sudah disamarkan; simpan versi lengkap fiktif
        db.prepare('INSERT INTO family (pilgrim_id, name, relation_json, phone) VALUES (?, ?, ?, ?)').run(p.id, f.name, json.str(f.relation), f.phone.replace(/\*/g, '0'))
      }
      for (const t of PROOF_TYPES) {
        const pr = p.proofs[t]
        const contentHash = pr.ref ? sha256Hex(JSON.stringify(pr.ref)) : null
        let lastHash = null
        // Event contoh diganti dengan catatan ber-hash sungguhan
        for (const e of p.events.filter((x) => x.type === t)) {
          lastHash = recordProofEvent(db, { pilgrimId: p.id, groupId: p.groupId, type: t, status: e.status, contentHash, byLabel: e.by, reason: e.reason || null, at: e.at })
        }
        db.prepare(`INSERT INTO proofs (pilgrim_id, type, status, ref_json, uploaded_at, checked_at, verifier, reason_json, content_hash, record_hash)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(p.id, t, pr.status, json.str(pr.ref), pr.uploadedAt, pr.checkedAt, pr.verifier ? (pr.verifier === 'v03' ? 'Verifikator #03' : 'Verifikator #07') : null, json.str(pr.reason), contentHash, lastHash)
      }
    }
    for (const [ppiuId, history] of Object.entries(badgeHistory)) {
      const ppiu = ppius.find((x) => x.id === ppiuId)
      for (const h of [...history].reverse()) {
        const hash = createRecord(db, 'badge', { ppiu: ppiuChainId(ppiu.license), badge: h.badge, note: h.note.en }, h.at)
        db.prepare('INSERT INTO badge_events (ppiu_id, at, badge, note_json, record_hash) VALUES (?, ?, ?, ?, ?)').run(ppiuId, h.at, h.badge, json.str(h.note), hash)
      }
    }
  })
}
