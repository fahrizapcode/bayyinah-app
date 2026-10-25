// Menulis semua catatan tertunda sekarang juga, tanpa menunggu jadwal
import { config } from './config.js'
import { openDb } from './db.js'
import { anchorPending } from './anchor.js'

const result = await anchorPending(openDb(config.dbPath))
console.info(JSON.stringify(result, null, 2))
