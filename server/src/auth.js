import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { authenticator } from 'otplib'
import { config } from './config.js'
import { HttpError } from './services.js'
import { maskPhone } from './domain.js'

authenticator.options = { window: 1 }

const sign = (payload, expiresIn) => jwt.sign(payload, config.jwtSecret, { expiresIn })

function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret)
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.')
  }
}

/* ---------- PPIU & verifikator: kata sandi + 2FA (TOTP) ---------- */

export function startLogin(db, email, password) {
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase())
  if (!user || !bcrypt.compareSync(password, user.password_hash)) throw new HttpError(401, 'Email or password is incorrect')
  if (user.role === 'ppiu') {
    const ppiu = db.prepare('SELECT status FROM ppius WHERE id = ?').get(user.ppiu_id)
    if (ppiu?.status === 'pending') throw new HttpError(403, 'Your registration is still being reviewed. You can sign in once it is approved.')
    if (ppiu?.status !== 'active') throw new HttpError(403, 'This agency account is not active')
  }
  const challenge = sign({ sub: user.id, purpose: '2fa' }, '5m')
  return { challenge, ...(config.demoMode ? { demoCode: authenticator.generate(user.totp_secret) } : {}) }
}

export function finishLogin(db, challenge, code) {
  const claims = verifyToken(challenge)
  if (claims.purpose !== '2fa') throw new HttpError(401, 'Invalid sign-in step')
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(claims.sub)
  if (!user || !authenticator.check(String(code).replace(/\s/g, ''), user.totp_secret)) throw new HttpError(401, 'The 2FA code is wrong or expired')
  const session = { sub: user.id, role: user.role, ppiuId: user.ppiu_id, name: user.display_name }
  return { token: sign(session, '12h'), user: { role: user.role, ppiuId: user.ppiu_id, displayName: user.display_name, email: user.email } }
}

/* ---------- Jamaah: OTP lewat WhatsApp ---------- */

const hashCode = (code) => crypto.createHash('sha256').update(config.jwtSecret + code).digest('hex')

export function findPilgrimByCode(db, code) {
  return db.prepare('SELECT * FROM pilgrims WHERE lower(token) = lower(?) OR id = ?').get(code.trim(), code.trim())
}

export function requestOtp(db, code) {
  const p = findPilgrimByCode(db, code)
  if (!p) throw new HttpError(404, 'Code not found')
  const otp = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  db.prepare('INSERT OR REPLACE INTO otps (token, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0)').run(p.token, hashCode(otp), Date.now() + 5 * 60_000)
  db.prepare('INSERT INTO outbox (to_phone, message, created_at) VALUES (?, ?, ?)').run(p.phone, `Kode masuk Bayyinah: ${otp}. Berlaku 5 menit. Jangan bagikan kode ini.`, new Date().toISOString())
  console.info(`[whatsapp] → ${maskPhone(p.phone)}: OTP sent`)
  return { token: p.token, phone: maskPhone(p.phone), ...(config.demoMode ? { demoCode: otp } : {}) }
}

export function verifyOtp(db, code, otp) {
  const p = findPilgrimByCode(db, code)
  if (!p) throw new HttpError(404, 'Code not found')
  const row = db.prepare('SELECT * FROM otps WHERE token = ?').get(p.token)
  if (!row || row.expires_at < Date.now()) throw new HttpError(401, 'The code has expired. Request a new one.')
  if (row.attempts >= 5) throw new HttpError(429, 'Too many attempts. Request a new code.')
  if (row.code_hash !== hashCode(String(otp))) {
    db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE token = ?').run(p.token)
    throw new HttpError(401, 'The code is wrong')
  }
  db.prepare('DELETE FROM otps WHERE token = ?').run(p.token)
  return { token: sign({ sub: p.id, role: 'pilgrim' }, '7d'), pilgrimToken: p.token }
}

/* ---------- Middleware ---------- */

export function requireRole(...roles) {
  return (req, _res, next) => {
    const header = req.get('authorization') || ''
    if (!header.startsWith('Bearer ')) return next(new HttpError(401, 'Please sign in first'))
    const claims = verifyToken(header.slice(7))
    if (!roles.includes(claims.role)) return next(new HttpError(403, 'You do not have access to this page'))
    req.user = claims
    next()
  }
}
