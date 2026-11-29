// Membuat akun verifikator Bayyinah.
// Pemakaian: npm --prefix server run add-verifier -- <email> <kata-sandi> "<nama tampilan>"
import { config } from './config.js'
import { openDb } from './db.js'
import { createStaffUser } from './services.js'

const [email, password, displayName] = process.argv.slice(2)
if (!email || !password || !displayName) {
  console.error('Pemakaian: npm --prefix server run add-verifier -- <email> <kata-sandi> "<nama tampilan>"')
  process.exit(1)
}

try {
  const db = openDb(config.dbPath)
  const { totp } = createStaffUser(db, { role: 'verifier', email, password, displayName })
  console.info(`Akun verifikator dibuat: ${email.toLowerCase()} (${displayName})`)
  console.info('\nDaftarkan 2FA di aplikasi autentikator (Google Authenticator, Authy, dll.):')
  console.info(`  Kunci rahasia : ${totp.secret}`)
  console.info(`  URI           : ${totp.uri}`)
  if (config.demoMode) console.info('\nDEMO_MODE=true: kode 2FA juga terisi otomatis saat masuk.')
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
