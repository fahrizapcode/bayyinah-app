// Menghapus database lokal dan file unggahan, lalu mengisi ulang data contoh
import fs from 'node:fs'
import { config } from './config.js'
import { openDb } from './db.js'
import { seed } from './seed.js'

for (const f of [config.dbPath, config.dbPath + '-wal', config.dbPath + '-shm']) fs.rmSync(f, { force: true })
fs.rmSync(config.uploadDir, { recursive: true, force: true })
seed(openDb(config.dbPath))
console.info(`Database reset with demo data: ${config.dbPath}`)
