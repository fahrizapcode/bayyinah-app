import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = process.env

export const config = {
  port: Number(env.PORT || 4000),
  dbPath: env.DB_PATH || path.join(root, 'data', 'bayyinah.db'),
  uploadDir: env.UPLOAD_DIR || path.join(root, 'uploads'),
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-change-me',
  pseudonymSalt: env.PSEUDONYM_SALT || 'dev-only-salt-change-me',
  // Mode demo: OTP dan kode 2FA ikut dikirim di respons supaya bisa dicoba tanpa WhatsApp
  demoMode: env.DEMO_MODE !== 'false',
  // Tanggal "hari ini" yang dipakai aturan batas waktu; kosong = tanggal asli
  demoToday: env.DEMO_TODAY || '',
  anchorIntervalMinutes: Number(env.ANCHOR_INTERVAL_MINUTES || 60),
  chain: {
    rpcUrl: env.RPC_URL || '',
    privateKey: env.ANCHOR_PRIVATE_KEY || '',
    registryAddress: env.REGISTRY_ADDRESS || '',
  },
}

export function today() {
  return config.demoToday || new Date().toISOString().slice(0, 10)
}

// Cap waktu "sekarang" pada tanggal hari ini (mengikuti DEMO_TODAY bila diisi)
export function nowStamp() {
  const t = new Date()
  return `${today()}T${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
}

if (!env.JWT_SECRET && env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production')
}
