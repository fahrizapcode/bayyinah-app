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
  // Mengunci tanggal "hari ini" (hanya untuk tes); kosong = tanggal asli
  demoToday: env.DEMO_TODAY || '',
  anchorIntervalMinutes: Number(env.ANCHOR_INTERVAL_MINUTES || 60),
  // Seberapa sering bukti yang lewat batas waktu dicek untuk dikirimi peringatan
  deadlineCheckMinutes: Number(env.DEADLINE_CHECK_MINUTES || 60),
  chain: {
    rpcUrl: env.RPC_URL || '',
    privateKey: env.ANCHOR_PRIVATE_KEY || '',
    registryAddress: env.REGISTRY_ADDRESS || '',
    // Alternatif ANCHOR_PRIVATE_KEY: server wallet Privy (private key dipegang Privy)
    privy: {
      appId: env.PRIVY_APP_ID || '',
      appSecret: env.PRIVY_APP_SECRET || '',
      walletId: env.PRIVY_WALLET_ID || '',
      apiUrl: env.PRIVY_API_URL || 'https://api.privy.io',
    },
  },
}

// Tanggal lokal server (bukan UTC), supaya pagi hari di WIB tidak terbaca sebagai hari kemarin
// Semua tanggal dan jam aplikasi mengikuti WIB, bukan zona waktu server (Railway memakai UTC)
const TZ = env.APP_TIMEZONE || 'Asia/Jakarta'
function wallClock(d = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((p) => [p.type, p.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

export function localDate(d = new Date()) {
  return wallClock(d).date
}

export function today() {
  return config.demoToday || localDate()
}

// Cap waktu "sekarang" pada tanggal hari ini (mengikuti DEMO_TODAY bila diisi)
export function nowStamp() {
  return `${today()}T${wallClock().time}`
}

if (!env.JWT_SECRET && env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production')
}
