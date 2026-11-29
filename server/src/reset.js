// Menghapus database lokal dan file unggahan, lalu membuat database kosong.
// Setelah ini, buat akun verifikator pertama dengan `npm --prefix server run add-verifier`.
import fs from 'node:fs'
import { config } from './config.js'
import { openDb } from './db.js'

for (const f of [config.dbPath, config.dbPath + '-wal', config.dbPath + '-shm']) fs.rmSync(f, { force: true })
fs.rmSync(config.uploadDir, { recursive: true, force: true })
openDb(config.dbPath).close()
console.info(`Database kosong dibuat: ${config.dbPath}`)
console.info('Buat akun verifikator: npm --prefix server run add-verifier -- <email> <kata-sandi> "<nama tampilan>"')
