import crypto from 'node:crypto'
import { id as keccakText } from 'ethers'
import { config } from './config.js'

// ID samaran jamaah untuk catatan publik: tidak bisa dilacak balik tanpa salt rahasia
export function pseudonymOf(pilgrimId) {
  return '0x' + crypto.createHmac('sha256', config.pseudonymSalt).update(pilgrimId).digest('hex')
}

export function sha256Hex(data) {
  return '0x' + crypto.createHash('sha256').update(data).digest('hex')
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical(value[k])]))
  }
  return value
}

// Menyimpan satu catatan dan mengembalikan hash-nya. Payload tidak boleh berisi data pribadi.
export function createRecord(db, kind, payload, at) {
  const body = canonical({ v: 1, kind, ...payload, at })
  const text = JSON.stringify(body)
  const hash = keccakText(text)
  db.prepare('INSERT OR IGNORE INTO records (hash, kind, payload_json, created_at) VALUES (?, ?, ?, ?)').run(hash, kind, text, at)
  return hash
}
