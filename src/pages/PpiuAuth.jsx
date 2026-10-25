import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon'
import { PillButton } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore } from '../lib/store'
import { api } from '../lib/api'

/* ---------- Daftar PPIU ---------- */
export function PpiuRegister() {
  const { tr } = useLang()
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', license: '', city: '', picName: '', email: '', phone: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/ppius/register', { method: 'POST', body: form })
      setDone(true)
    } catch (err) {
      setError(err.status === 409 ? tr('Nomor izin ini sudah terdaftar di Bayyinah.', 'This license number is already registered on Bayyinah.') : err.message)
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const steps = [
      { s: 'done', t: tr('Formulir diterima', 'Form received'), d: tr('Hari ini', 'Today') },
      { s: 'active', t: tr('Nomor izin dicocokkan ke daftar resmi Kemenhaj', 'License matched with the official ministry list'), d: tr('1–2 hari kerja', '1–2 working days') },
      { s: 'next', t: tr('Akun aktif dan 2FA disiapkan', 'Account activated and 2FA set up'), d: tr('Lewat email', 'By email') },
      { s: 'next', t: tr('Buat grup keberangkatan pertama', 'Create your first departure group'), d: tr('Di dasbor', 'In the dashboard') },
    ]
    return (
      <div className="page page--narrow">
        <div className="container">
          <div className="authcard">
            <span className="authcard__icon authcard__icon--ok"><Icon name="check" size={26} stroke={2.4} /></span>
            <h1>{tr('Pendaftaran diterima', 'Registration received')}</h1>
            <p>{tr('Akun aktif setelah nomor izin PPIU Anda cocok dengan daftar resmi. Kami kabari lewat email dan WhatsApp.', 'Your account activates once your PPIU license matches the official list. We will let you know by email and WhatsApp.')}</p>
            <ol className="checklist">
              {steps.map((s) => (
                <li key={s.t} className={'checklist__' + s.s}>
                  <span><Icon name={s.s === 'done' ? 'check' : s.s === 'active' ? 'clock' : 'plus'} size={14} stroke={2.4} /></span>
                  <div><b>{s.t}</b><small>{s.d}</small></div>
                </li>
              ))}
            </ol>
            <PillButton to="/mitra/masuk" className="pill--block">{tr('Coba dasbor contoh', 'Try the sample dashboard')}</PillButton>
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
          <h2>{tr('Penanggung jawab', 'Person in charge')}</h2>
          <label className="field"><span>{tr('Nama lengkap', 'Full name')}</span><input id="reg-pic" required value={form.picName} onChange={set('picName')} /></label>
          <div className="row2">
            <label className="field"><span>Email</span><input id="reg-email" type="email" required value={form.email} onChange={set('email')} /></label>
            <label className="field"><span>WhatsApp</span><input id="reg-phone" required inputMode="tel" minLength={9} value={form.phone} onChange={set('phone')} /></label>
          </div>
          <label className="check">
            <input id="reg-agree" type="checkbox" required />
            <span>{tr('Saya setuju dengan syarat layanan dan perjanjian pemrosesan data jamaah, serta memahami bahwa lencana bisa dicabut.', 'I agree to the terms of service and pilgrim data processing agreement, and understand that the badge can be revoked.')}</span>
          </label>
          {error && <p className="formerror" role="alert">{error}</p>}
          <PillButton type="submit" className="pill--block" disabled={busy}>{tr('Kirim pendaftaran', 'Submit registration')}</PillButton>
          <p className="muted small center">{tr('Sudah punya akun?', 'Already have an account?')} <Link to="/mitra/masuk">{tr('Masuk', 'Sign in')}</Link></p>
        </form>
      </div>
    </div>
  )
}

/* ---------- Masuk PPIU / verifikator: kata sandi + 2FA ---------- */
const DEMO_ACCOUNTS = {
  ppiu: { email: 'admin@alhijrah-wisata.co.id', home: '/mitra' },
  verifier: { email: 'verifikator@bayyinah.id', home: '/verifikator' },
}

export function StaffLogin({ role = 'ppiu' }) {
  const { tr } = useLang()
  const { setSession } = useStore()
  const navigate = useNavigate()
  const demo = DEMO_ACCOUNTS[role]
  const [email, setEmail] = useState(demo.email)
  const [password, setPassword] = useState('contoh-demo')
  const [step, setStep] = useState(null) // { challenge, demoCode }
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const title = role === 'ppiu' ? tr('Masuk dasbor PPIU', 'Sign in to the agency dashboard') : tr('Masuk konsol verifikator', 'Sign in to the verifier console')

  return (
    <div className="page page--narrow">
      <div className="container">
        <div className="authcard">
          {!step ? (
            <>
              <span className="authcard__icon"><Icon name="lock" size={24} /></span>
              <h1>{title}</h1>
              <p>{tr('Akun contoh sudah terisi untuk demo.', 'A sample account is filled in for the demo.')}</p>
              <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
                const r = await api('/auth/login', { method: 'POST', body: { email, password } })
                setStep(r)
                setCode(r.demoCode || '')
              }) }}>
                <label className="field"><span>Email</span><input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
                <label className="field"><span>{tr('Kata sandi', 'Password')}</span><input id="login-pass" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
                {error && <p className="formerror" role="alert">{error}</p>}
                <PillButton type="submit" className="pill--block" disabled={busy}>{tr('Lanjut', 'Continue')}</PillButton>
              </form>
              {role === 'ppiu'
                ? <p className="muted small center">{tr('Belum terdaftar?', 'Not registered?')} <Link to="/mitra/daftar">{tr('Daftarkan travel', 'Register your agency')}</Link></p>
                : <p className="muted small center"><Link to="/mitra/masuk">{tr('Masuk sebagai PPIU', 'Sign in as an agency')}</Link></p>}
            </>
          ) : (
            <>
              <span className="authcard__icon"><Icon name="shield" size={24} /></span>
              <h1>{tr('Verifikasi dua langkah', 'Two-step verification')}</h1>
              <p>{tr('Masukkan 6 angka dari aplikasi autentikator Anda.', 'Enter the 6 digits from your authenticator app.')}</p>
              <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
                const r = await api('/auth/2fa', { method: 'POST', body: { challenge: step.challenge, code } })
                if (r.user.role !== role) throw new Error(tr('Akun ini bukan akun untuk halaman ini.', 'This account is not for this page.'))
                setSession({ staff: r })
                navigate(demo.home, { replace: true })
              }) }}>
                <label className="field field--lg"><span>{tr('Kode 2FA', '2FA code')}</span><input id="login-2fa" required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} /></label>
                {step.demoCode && <p className="muted small">{tr('Mode demo: kode dari aplikasi autentikator sudah diisikan.', 'Demo mode: the authenticator code has been filled in.')}</p>}
                {error && <p className="formerror" role="alert">{error}</p>}
                <PillButton type="submit" className="pill--block" disabled={busy}>{tr('Masuk', 'Sign in')}</PillButton>
              </form>
              <button className="linkbtn" onClick={() => setStep(null)}>{tr('Kembali', 'Back')}</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
