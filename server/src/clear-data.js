// Mengosongkan data operasional tapi MENYIMPAN akun login.
// Yang disimpan: semua akun (verifikator & PPIU) dan travel yang punya akun (lencananya kembali "Belum ada riwayat").
// Yang dihapus: travel tanpa akun, grup, jamaah, bukti, setoran, laporan, log akses file, catatan, batch, riwayat lencana, pesan, dan file unggahan.
// Pemakaian: npm --prefix server run clear-data
import fs from 'node:fs'
import { config, today } from './config.js'
import { openDb, tx } from './db.js'

const db = openDb(config.dbPath)
const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n

tx(db, () => {
  // Urutan mengikuti foreign key: anak dulu, baru induk
  for (const t of ['otps', 'outbox', 'reports', 'file_access', 'deposits', 'audit', 'events', 'family', 'proofs', 'pilgrims', 'groups', 'badge_events', 'records', 'batches']) {
    db.prepare(`DELETE FROM ${t}`).run()
  }
  db.prepare('DELETE FROM ppius WHERE id NOT IN (SELECT ppiu_id FROM users WHERE ppiu_id IS NOT NULL)').run()
  db.prepare("UPDATE ppius SET badge = 'new', checked_at = ? WHERE badge != 'revoked'").run(today())
})
fs.rmSync(config.uploadDir, { recursive: true, force: true })

console.info(`Data dikosongkan: ${config.dbPath}`)
console.info(`Disimpan: ${count('users')} akun, ${count('ppius')} travel yang punya akun`)
for (const u of db.prepare('SELECT role, email FROM users ORDER BY role DESC, id').all()) console.info(`  - ${u.role.padEnd(8)} ${u.email}`)
