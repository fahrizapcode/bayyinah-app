import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BackButton, Logo, PillButton, QRCode } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore } from '../lib/store'
import { api } from '../lib/api'

/* ---------- Daftar PPIU ---------- */
export function PpiuRegister() {
  const { tr } = useLang()
  const [done, setDone] = useState(null) // { id, status, totp }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', license: '', city: '', since: '', picName: '', email: '', phone: '', password: '', password2: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (form.password !== form.password2) return setError(tr('Konfirmasi kata sandi tidak sama.', 'Passwords do not match.'))
    setBusy(true)
    setError('')
    try {
      const { password2: _confirm, since, ...rest } = form
      setDone(await api('/ppius/register', { method: 'POST', body: { ...rest, ...(since ? { since: Number(since) } : {}) } }))
    } catch (err) {
      setError(err.message) // pesan dari server sudah sesuai bahasa yang dipilih
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const steps = [
      { s: 'done', t: tr('Formulir dan akun dibuat', 'Form and account created'), d: tr('Hari ini', 'Today') },
      { s: 'active', t: tr('Verifikator mencocokkan nomor izin ke daftar resmi Kemenhaj', 'A verifier matches the license with the official ministry list'), d: tr('1–2 hari kerja', '1–2 working days') },
      { s: 'next', t: tr('Masuk dengan email, kata sandi, dan kode 2FA', 'Sign in with email, password, and 2FA code'), d: tr('Setelah disetujui', 'Once approved') },
      { s: 'next', t: tr('Buat grup keberangkatan pertama', 'Create your first departure group'), d: tr('Di dasbor', 'In the dashboard') },
    ]
    return (
      <div className="page page--narrow">
        <div className="container">
          <div className="authcard">
            <span className="authcard__icon authcard__icon--ok"><Icon name="check" size={26} stroke={2.4} /></span>
            <h1>{tr('Pendaftaran diterima', 'Registration received')}</h1>
            <p>{tr('Akun Anda bisa dipakai setelah verifikator mencocokkan nomor izin PPIU ke daftar resmi.', 'Your account can be used once a verifier matches your PPIU license with the official list.')}</p>
            <div className="totpsetup">
              <QRCode value={done.totp.uri} size={148} label={tr('QR untuk aplikasi autentikator', 'QR for the authenticator app')} />
              <div>
                <b>{tr('Siapkan 2FA sekarang', 'Set up 2FA now')}</b>
                <p className="muted small">{tr('Pindai QR ini dengan Google Authenticator, Authy, atau aplikasi sejenis. Kode 6 angka dari aplikasi itu diminta setiap kali Anda masuk.', 'Scan this QR with Google Authenticator, Authy, or a similar app. Its 6-digit code is asked every time you sign in.')}</p>
                <p className="muted small">{tr('Atau ketik kunci ini:', 'Or type this key:')} <code>{done.totp.secret}</code></p>
                <p className="muted small"><Icon name="alert" size={14} /> {tr('QR dan kunci ini hanya ditampilkan sekali.', 'This QR and key are shown only once.')}</p>
              </div>
            </div>
            <ol className="checklist">
              {steps.map((s) => (
                <li key={s.t} className={'checklist__' + s.s}>
                  <span><Icon name={s.s === 'done' ? 'check' : s.s === 'active' ? 'clock' : 'plus'} size={14} stroke={2.4} /></span>
                  <div><b>{s.t}</b><small>{s.d}</small></div>
                </li>
              ))}
            </ol>
            <PillButton to="/masuk" className="pill--block">{tr('Ke halaman masuk', 'Go to sign in')}</PillButton>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="container regsplit">
        <div className="regsplit__intro">
          <h1>{tr('Daftarkan travel Anda di', 'Register your agency on')} <b>Bayyinah</b></h1>
          <p>{tr('Tunjukkan kepada calon jamaah bahwa setoran mereka benar-benar dipakai untuk memesan.', 'Show prospective pilgrims that their deposits really are used to book.')}</p>
          <ul className="ticks ticks--lg">
            <li>{tr('Lencana ber-QR untuk brosur dan media sosial', 'A QR badge for brochures and social media')}</li>
            <li>{tr('Unggah bukti per grup, bukan per orang', 'Upload proof per group, not per person')}</li>
            <li>{tr('Jamaah dan keluarga dapat kabar tanpa menelepon Anda', 'Pilgrims and families get updates without calling you')}</li>
          </ul>
          <div className="pricebox">
            <b>Rp35.000</b>
            <span>{tr('per jamaah per keberangkatan. Tanpa biaya bulanan selama pilot.', 'per pilgrim per departure. No monthly fee during the pilot.')}</span>
          </div>
          <p className="muted small">{tr('Aturan lencana sama untuk semua travel. Tidak ada paket berbayar yang menaikkan status lencana.', 'Badge rules are the same for every agency. No paid plan can raise a badge.')}</p>
        </div>
        <form className="formcard" onSubmit={submit}>
          <h2>{tr('Data travel', 'Agency details')}</h2>
          <label className="field"><span>{tr('Nama travel', 'Agency name')}</span><input id="reg-name" required minLength={3} value={form.name} onChange={set('name')} placeholder="PT ..." /></label>
          <div className="row2">
            <label className="field"><span>{tr('Nomor izin PPIU', 'PPIU license number')}</span><input id="reg-license" required inputMode="numeric" pattern="\d{8,14}" title={tr('8–14 angka', '8–14 digits')} value={form.license} onChange={set('license')} placeholder="912xxxxxxxx" /></label>
            <label className="field"><span>{tr('Kota', 'City')}</span><input id="reg-city" required value={form.city} onChange={set('city')} placeholder="Bandung" /></label>
          </div>
          <label className="field"><span>{tr('Tahun berdiri (opsional)', 'Year founded (optional)')}</span><input id="reg-since" type="number" min="1950" max={new Date().getFullYear()} value={form.since} onChange={set('since')} placeholder="2014" /></label>
          <h2>{tr('Penanggung jawab', 'Person in charge')}</h2>
          <label className="field"><span>{tr('Nama lengkap', 'Full name')}</span><input id="reg-pic" required value={form.picName} onChange={set('picName')} /></label>
          <div className="row2">
            <label className="field"><span>Email</span><input id="reg-email" type="email" required value={form.email} onChange={set('email')} /></label>
            <label className="field"><span>WhatsApp</span><input id="reg-phone" required inputMode="tel" minLength={9} value={form.phone} onChange={set('phone')} /></label>
          </div>
          <h2>{tr('Akun dasbor', 'Dashboard account')}</h2>
          <div className="row2">
            <label className="field"><span>{tr('Kata sandi', 'Password')}</span><input id="reg-pass" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} placeholder={tr('Minimal 8 karakter', 'At least 8 characters')} /></label>
            <label className="field"><span>{tr('Ulangi kata sandi', 'Repeat password')}</span><input id="reg-pass2" type="password" required minLength={8} autoComplete="new-password" value={form.password2} onChange={set('password2')} /></label>
          </div>
          <label className="check">
            <input id="reg-agree" type="checkbox" required />
            <span>{tr('Saya setuju dengan syarat layanan dan perjanjian pemrosesan data jamaah, serta memahami bahwa lencana bisa dicabut.', 'I agree to the terms of service and pilgrim data processing agreement, and understand that the badge can be revoked.')}</span>
          </label>
          {error && <p className="formerror" role="alert">{error}</p>}
          <PillButton type="submit" className="pill--block" disabled={busy}>{tr('Kirim pendaftaran', 'Submit registration')}</PillButton>
          <p className="muted small center">{tr('Sudah punya akun?', 'Already have an account?')} <Link to="/masuk">{tr('Masuk', 'Sign in')}</Link></p>
        </form>
      </div>
    </div>
  )
}

/* ---------- Halaman masuk: PPIU atau verifikator, kata sandi + 2FA ---------- */
const HOME = { ppiu: '/mitra', verifier: '/verifikator' }

export function SignIn() {
  const { tr } = useLang()
  const { setSession } = useStore()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const role = params.get('peran') === 'verifikator' ? 'verifier' : 'ppiu'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [step, setStep] = useState(null) // { challenge, demoCode }
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const switchRole = (next) => {
    if (next === role) return
    setParams(next === 'verifier' ? { peran: 'verifikator' } : {}, { replace: true })
    setStep(null)
    setError('')
  }

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message) // pesan dari server sudah sesuai bahasa yang dipilih
    } finally {
      setBusy(false)
    }
  }

  // Akun tidak cocok dengan peran yang dipilih: kembali ke langkah pertama dengan peran yang benar
  const wrongRole = (actual) => {
    setParams(actual === 'verifier' ? { peran: 'verifikator' } : {}, { replace: true })
    setStep(null)
    setError(actual === 'verifier'
      ? tr('Ini akun verifikator, jadi pilihan sudah dipindah ke "Verifikator". Tekan Lanjut untuk masuk lagi.', 'This is a verifier account, so the choice has moved to "Verifier". Press Continue to sign in again.')
      : tr('Ini akun PPIU, jadi pilihan sudah dipindah ke "PPIU / travel". Tekan Lanjut untuk masuk lagi.', 'This is an agency account, so the choice has moved to "Agency". Press Continue to sign in again.'))
  }

  const roles = [
    { id: 'ppiu', icon: 'plane', label: tr('PPIU / travel', 'Agency') },
    { id: 'verifier', icon: 'check', label: tr('Verifikator', 'Verifier') },
  ]

  return (
    <div className="signin">
      <aside className="signin__art">
        {/* Ilustrasi sementara; ganti file public/images/masuk.webp dengan gambar final */}
        <img src="/images/masuk.webp" alt="" width="825" height="1024" />
        <div className="signin__caption">
          <Logo light />
          <p>{tr('Setiap bukti dicek ke sumber aslinya sebelum jamaah melihatnya.', 'Every proof is checked at its source before pilgrims see it.')}</p>
        </div>
      </aside>

      <main className="signin__main">
        <div className="signin__top">
          <span className="signin__home"><BackButton to="/" label={tr('Kembali ke beranda', 'Back to home')} /><span>{tr('Kembali', 'Back')}</span></span>
        </div>

        <div className="signin__form">
          {!step ? (
            <>
              <img className="signin__mark" src="/images/logo-mark.png" alt="Bayyinah" width="260" height="260" />
              <h1>{tr('Masuk ke Bayyinah', 'Sign in to Bayyinah')}</h1>
              <p className="muted">{role === 'ppiu'
                ? tr('Kelola grup keberangkatan dan unggah bukti pemesanan jamaah.', 'Manage departure groups and upload pilgrim booking proof.')
                : tr('Periksa bukti yang masuk dan tinjau pendaftaran travel.', 'Review incoming proof and agency registrations.')}</p>
              <div className="segmented signin__roles" role="radiogroup" aria-label={tr('Masuk sebagai', 'Sign in as')}>
                {roles.map((r) => (
                  <button key={r.id} type="button" role="radio" aria-checked={role === r.id} className={role === r.id ? 'is-on' : ''} onClick={() => switchRole(r.id)}>
                    <Icon name={r.icon} size={16} /> {r.label}
                  </button>
                ))}
              </div>
              <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
                const r = await api('/auth/login', { method: 'POST', body: { email, password } })
                setStep(r)
                setCode(r.demoCode || '')
              }) }}>
                <label className="field"><span>Email</span><input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
                <label className="field"><span>{tr('Kata sandi', 'Password')}</span><input id="login-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
                {error && <p className="formerror" role="alert">{error}</p>}
                <PillButton type="submit" disabled={busy}>{busy ? tr('Memeriksa…', 'Checking…') : tr('Lanjut', 'Continue')}</PillButton>
              </form>
              {/* Tetap dirender untuk verifikator (tak terlihat) supaya posisi form tidak bergeser saat ganti peran */}
              <p className={'muted small center' + (role === 'ppiu' ? '' : ' is-hidden')} aria-hidden={role !== 'ppiu'}>
                {tr('Belum terdaftar?', 'Not registered?')} <Link to="/mitra/daftar" tabIndex={role === 'ppiu' ? undefined : -1}>{tr('Daftarkan travel', 'Register your agency')}</Link>
              </p>
            </>
          ) : (
            <>
              <span className="authcard__icon"><Icon name="shield" size={24} /></span>
              <h1>{tr('Verifikasi dua langkah', 'Two-step verification')}</h1>
              <p className="muted">{tr('Masukkan 6 angka dari aplikasi autentikator Anda.', 'Enter the 6 digits from your authenticator app.')}</p>
              <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
                const r = await api('/auth/2fa', { method: 'POST', body: { challenge: step.challenge, code } })
                if (r.user.role !== role) return wrongRole(r.user.role)
                setSession({ staff: r })
                navigate(HOME[role], { replace: true })
              }) }}>
                <label className="field field--lg"><span>{tr('Kode 2FA', '2FA code')}</span><input id="login-2fa" required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} /></label>
                {step.demoCode && <p className="muted small">{tr('Mode demo: kode dari aplikasi autentikator sudah diisikan.', 'Demo mode: the authenticator code has been filled in.')}</p>}
                {error && <p className="formerror" role="alert">{error}</p>}
                <PillButton type="submit" disabled={busy}>{tr('Masuk', 'Sign in')}</PillButton>
              </form>
              <button className="linkbtn" onClick={() => { setStep(null); setError('') }}>{tr('Kembali', 'Back')}</button>
            </>
          )}
        </div>

        <p className="signin__foot muted small">{tr('Bayyinah tidak memegang dana jamaah.', 'Bayyinah never holds pilgrim funds.')}</p>
      </main>
    </div>
  )
}
