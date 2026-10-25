import { useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { BadgeChip, Disclaimer, HashLine, Modal, PillButton, Progress, StatusPill } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, effectiveStatus, deadlineOf, daysBetween } from '../lib/store'
import { PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES, STATUS_LABEL, TODAY } from '../lib/data'

function maskPhone(p) {
  return p.slice(0, 4) + '****' + p.slice(-4)
}

/* ---------- 1. Masukkan kode ---------- */
export function JamaahAccess() {
  const { tr } = useLang()
  const { pilgrimByToken, pilgrims } = useStore()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState(params.get('kode') || '')
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const p = pilgrimByToken(code.trim())
    if (!p) return setError(tr('Kode tidak ditemukan. Periksa lagi pesan WhatsApp dari travel Anda, atau gunakan kode contoh di bawah.', 'Code not found. Check the WhatsApp message from your agency again, or use a sample code below.'))
    navigate('/s/' + p.token)
  }

  const samples = ['siti', 'darman'].map((k) => pilgrims.find((p) => p.id === k))

  return (
    <div className="page page--narrow">
      <div className="container">
        <div className="authcard">
          <span className="authcard__icon"><Icon name="whatsapp" size={26} /></span>
          <h1>{tr('Cek status pemesanan umrah', 'Check your umrah booking status')}</h1>
          <p>{tr('Masukkan kode yang dikirim travel Anda lewat WhatsApp. Biasanya diawali BYN-.', 'Enter the code your agency sent you on WhatsApp. It usually starts with BYN-.')}</p>
          <form onSubmit={submit} className="stack">
            <label className="field field--lg">
              <span>{tr('Kode jamaah', 'Pilgrim code')}</span>
              <input id="pilgrim-code" value={code} onChange={(e) => { setCode(e.target.value); setError('') }} placeholder="BYN-XXXX" autoComplete="off" />
            </label>
            {error && <p className="formerror" role="alert">{error}</p>}
            <PillButton type="submit" className="pill--block">{tr('Lanjut', 'Continue')}</PillButton>
          </form>
          <div className="samples">
            <small>{tr('Kode contoh untuk demo', 'Sample codes for the demo')}</small>
            {samples.map((s) => (
              <button key={s.id} type="button" onClick={() => setCode(s.token)}>
                <b>{s.token}</b> {s.name}
              </button>
            ))}
          </div>
        </div>
        <p className="authnote">
          <Icon name="lock" size={15} />
          {tr('Kami tidak meminta nomor paspor atau PIN bank. Jangan berikan data itu kepada siapa pun yang mengaku dari Bayyinah.', 'We never ask for your passport number or bank PIN. Never give these to anyone claiming to be from Bayyinah.')}
        </p>
      </div>
    </div>
  )
}

/* ---------- 2. OTP ---------- */
export function JamaahOtp() {
  const { token } = useParams()
  const { tr } = useLang()
  const { pilgrimByToken } = useStore()
  const navigate = useNavigate()
  const p = pilgrimByToken(token)
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const refs = useRef([])

  if (!p) return <NotFound />

  const setDigit = (i, v) => {
    const clean = v.replace(/\D/g, '')
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split('')
      setDigits([...next, ...Array(6 - next.length).fill('')])
      refs.current[Math.min(next.length, 5)]?.focus()
      return
    }
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    setError('')
    if (clean && i < 5) refs.current[i + 1]?.focus()
  }

  const submit = (e) => {
    e.preventDefault()
    if (digits.join('').length < 6) return setError(tr('Masukkan 6 angka kode.', 'Enter all 6 digits.'))
    navigate('/s/' + p.token + '/status')
  }

  return (
    <div className="page page--narrow">
      <div className="container">
        <div className="authcard">
          <span className="authcard__icon"><Icon name="lock" size={24} /></span>
          <h1>{tr('Masukkan kode OTP', 'Enter the OTP code')}</h1>
          <p>
            {tr('Kami mengirim 6 angka ke WhatsApp', 'We sent 6 digits to WhatsApp')} <b>{maskPhone(p.phone)}</b>.{' '}
            {tr('Kode berlaku 5 menit.', 'The code is valid for 5 minutes.')}
          </p>
          <form onSubmit={submit} className="stack">
            <div className="otp">
              {digits.map((d, i) => (
                <input key={i} id={'otp-' + i} ref={(el) => (refs.current[i] = el)} value={d} inputMode="numeric" maxLength={6} aria-label={`Digit ${i + 1}`}
                  onChange={(e) => setDigit(i, e.target.value)}
                  onKeyDown={(e) => e.key === 'Backspace' && !d && i > 0 && refs.current[i - 1]?.focus()} />
              ))}
            </div>
            {error && <p className="formerror" role="alert">{error}</p>}
            <PillButton type="submit" className="pill--block">{tr('Buka status saya', 'Open my status')}</PillButton>
          </form>
          <div className="samples">
            <small>{tr('Demo: angka apa saja bisa dipakai', 'Demo: any 6 digits work')}</small>
            <button type="button" onClick={() => setDigits('123456'.split(''))}><b>123456</b> {tr('isi otomatis', 'autofill')}</button>
          </div>
          <button type="button" className="linkbtn">{tr('Kirim ulang kode', 'Resend code')}</button>
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  const { tr } = useLang()
  return (
    <div className="page page--narrow container">
      <div className="authcard">
        <h1>{tr('Tautan tidak berlaku', 'This link is not valid')}</h1>
        <p>{tr('Minta tautan baru ke travel Anda, atau masukkan kode secara manual.', 'Ask your agency for a new link, or enter your code manually.')}</p>
        <PillButton to="/cek">{tr('Masukkan kode', 'Enter code')}</PillButton>
      </div>
    </div>
  )
}

/* ---------- 3. Halaman status ---------- */
export function JamaahStatus() {
  const { token } = useParams()
  const { tr, pick, fmtDate, fmtDateTime, fmtMoney } = useLang()
  const { pilgrimByToken, groupById, ppiuById, dispatch, toast } = useStore()
  const p = pilgrimByToken(token)
  const [proofModal, setProofModal] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  if (!p) return <NotFound />
  const g = groupById(p.groupId)
  const ppiu = ppiuById(g.ppiuId)
  const left = daysBetween(TODAY, g.depart)
  const statuses = PROOF_TYPES.map((t) => effectiveStatus(p.proofs[t], g, t))
  const verified = statuses.filter((s) => s === 'verified').length
  const late = statuses.filter((s) => s === 'late').length

  // Linimasa: kejadian yang sudah terjadi + batas waktu yang akan datang
  const upcoming = PROOF_TYPES.filter((t) => p.proofs[t].status !== 'verified').map((t) => ({ at: deadlineOf(g, t), type: t, status: 'deadline' }))
  const timeline = [...p.events.map((e) => ({ ...e })), ...upcoming, { at: g.depart, status: 'depart' }].sort((a, b) => b.at.localeCompare(a.at))

  const summaryTone = late ? 'late' : verified === 4 ? 'verified' : 'checking'

  return (
    <div className="page page--status">
      <div className="container container--status">
        <header className="greet">
          <p>Assalamu'alaikum,</p>
          <h1>{p.name}</h1>
          <div className="greet__meta">
            <Link to={'/ppiu/' + ppiu.id} className="greet__ppiu">{ppiu.name} <BadgeChip badge={ppiu.badge} /></Link>
          </div>
        </header>

        <section className={'summary summary--' + summaryTone}>
          <div className="summary__count">
            <b>{verified}<small>/4</small></b>
            <span>{tr('bukti sudah dicek', 'proofs checked')}</span>
          </div>
          <div className="summary__text">
            {late > 0 ? (
              <>
                <h2>{tr(`${late} bukti terlambat`, `${late} ${late > 1 ? 'proofs' : 'proof'} overdue`)}</h2>
                <p>{tr('Travel belum mengunggah bukti sampai batas waktunya. Tanyakan langsung ke travel Anda. Kami juga sudah memberi tahu keluarga Anda.', 'Your agency has not uploaded proof by the deadline. Ask your agency directly. We have also notified your family.')}</p>
              </>
            ) : verified === 4 ? (
              <>
                <h2>{tr('Semua bukti sudah dicek', 'All proofs have been checked')}</h2>
                <p>{tr('Tiket, kedua hotel, dan visa Anda ada di sumber aslinya. Kami tetap mengecek ulang sampai H-1.', 'Your ticket, both hotels, and visa exist at their sources. We keep rechecking until D-1.')}</p>
              </>
            ) : (
              <>
                <h2>{tr('Pemesanan berjalan sesuai jadwal', 'Bookings are on schedule')}</h2>
                <p>{tr('Bukti yang belum ada masih dalam batas waktunya.', 'Proofs still missing are within their deadlines.')}</p>
              </>
            )}
          </div>
          <div className="summary__depart">
            <Icon name="calendar" size={20} />
            <div>
              <b>{left > 0 ? tr(`${left} hari lagi`, `${left} days to go`) : tr('Sudah berangkat', 'Departed')}</b>
              <span>{tr('Berangkat', 'Departs')} {fmtDate(g.depart, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </section>

        <section className="bigproofs" aria-label={tr('Empat bukti', 'Four proofs')}>
          {PROOF_TYPES.map((t, i) => {
            const pr = p.proofs[t]
            const st = statuses[i]
            const dl = deadlineOf(g, t)
            return (
              <article key={t} className={'bigproof bigproof--' + st}>
                <span className="bigproof__icon"><Icon name={PROOF_ICON[t]} size={26} /></span>
                <div className="bigproof__main">
                  <h3>{pick(PROOF_LABEL[t])}</h3>
                  <StatusPill status={st} large />
                  <p className="bigproof__detail">
                    {st === 'verified' && <>{pick(pr.ref)}<br />{tr('Dicek', 'Checked')} {fmtDate(pr.checkedAt)} · {tr('ke', 'at')} {t === 'ticket' ? g.airline : t === 'visa' ? tr('sistem visa', 'visa system') : 'Nusuk Masar'}</>}
                    {st === 'checking' && <>{tr('Diunggah travel', 'Uploaded by agency')} {fmtDate(pr.uploadedAt)}. {tr('Hasil cek paling lambat 48 jam.', 'Result within 48 hours.')}</>}
                    {st === 'waiting' && <>{tr('Travel wajib mengunggah sebelum', 'Agency must upload before')} {fmtDate(dl)} (H-{g.thresholds[t]}).</>}
                    {st === 'late' && <>{tr('Batas waktunya', 'The deadline was')} {fmtDate(dl)} (H-{g.thresholds[t]}). {tr('Sudah lewat', 'Passed')} {Math.abs(daysBetween(TODAY, dl))} {tr('hari.', 'days ago.')}</>}
                    {st === 'rejected' && <>{tr('Alasan:', 'Reason:')} {pick(pr.reason)}. {tr('Travel sedang memperbaiki.', 'The agency is fixing it.')}</>}
                  </p>
                </div>
                {pr.hash && (
                  <button className="bigproof__check" onClick={() => setProofModal(t)}>
                    <Icon name="shield" size={18} />
                    {tr('Cek keaslian', 'Verify record')}
                  </button>
                )}
              </article>
            )
          })}
        </section>

        <div className="statusgrid">
          <section className="panel">
            <h2>{tr('Linimasa', 'Timeline')}</h2>
            <ol className="timeline">
              {timeline.map((e, i) => {
                const future = e.status === 'deadline' || e.status === 'depart'
                return (
                  <li key={i} className={'timeline__item timeline__item--' + e.status + (future ? ' is-future' : '')}>
                    <span className="timeline__dot" />
                    <div>
                      <div className="timeline__top">
                        <b>
                          {e.status === 'depart' && tr('Keberangkatan', 'Departure')}
                          {e.status === 'deadline' && <>{tr('Batas bukti', 'Proof due')}: {pick(PROOF_LABEL[e.type])}</>}
                          {e.status === 'uploaded' && <>{pick(PROOF_LABEL[e.type])} {tr('diunggah travel', 'uploaded by agency')}</>}
                          {(e.status === 'verified' || e.status === 'rejected') && <>{pick(PROOF_LABEL[e.type])}: {pick(STATUS_LABEL[e.status]).toLowerCase()}</>}
                        </b>
                        <small>{e.at.includes('T') ? fmtDateTime(e.at) : fmtDate(e.at)}</small>
                      </div>
                      {e.reason && <p>{pick(e.reason)}</p>}
                      {e.by && <small className="muted">{tr('oleh', 'by')} {e.by}</small>}
                      {e.hash && <HashLine hash={e.hash} />}
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <div className="stack">
            <section className="panel">
              <h2>{tr('Setoran', 'Payments')}</h2>
              <div className="money">
                <b>{fmtMoney(p.paid)}</b>
                <span>{tr('dari', 'of')} {fmtMoney(g.price)}</span>
              </div>
              <Progress value={p.paid} total={g.price} tone="gold" />
              <p className="muted small">{tr('Dari bukti setoran ke rekening penampungan PPIU. Bayyinah tidak menerima atau menyimpan uang Anda.', "From deposit receipts into the agency's escrow account. Bayyinah never receives or holds your money.")}</p>
            </section>

            <section className="panel">
              <h2>{tr('Keluarga yang ikut memantau', 'Family following along')}</h2>
              {p.family.length === 0 && <p className="muted">{tr('Belum ada. Tambahkan anak atau kerabat agar mereka dapat kabar lewat WhatsApp.', 'Nobody yet. Add a child or relative so they get updates on WhatsApp.')}</p>}
              <ul className="family">
                {p.family.map((f) => (
                  <li key={f.phone}><span className="app__avatar">{f.name[0]}</span><div><b>{f.name}</b><small>{pick(f.relation)} · {f.phone}</small></div><Icon name="bell" size={16} /></li>
                ))}
              </ul>
              <button className="btn btn--outline" onClick={() => setShareOpen(true)}><Icon name="whatsapp" size={18} />{tr('Bagikan ke keluarga', 'Share with family')}</button>
            </section>

            <section className="panel panel--soft">
              <h2>{tr('Ada data yang salah?', 'Something wrong?')}</h2>
              <p className="muted">{tr('Misalnya nama berbeda dengan paspor atau tanggal tidak sesuai.', 'For example, the name differs from your passport or the dates are wrong.')}</p>
              <button className="btn btn--outline" onClick={() => setReportOpen(true)}><Icon name="flag" size={18} />{tr('Laporkan', 'Report it')}</button>
            </section>
          </div>
        </div>

        <Disclaimer />
      </div>

      {proofModal && (
        <Modal title={tr('Cek keaslian catatan', 'Verify the record')} onClose={() => setProofModal(null)}>
          <p>{tr('Setiap bukti dan perubahan status dicatat sebagai sidik digital (hash) di blockchain publik. Siapa pun bisa mencocokkannya, dan tidak ada yang bisa mengubahnya diam-diam.', 'Every proof and status change is recorded as a digital fingerprint (hash) on a public blockchain. Anyone can match it, and nobody can quietly change it.')}</p>
          <dl className="kv">
            <dt>{tr('Bukti', 'Proof')}</dt><dd>{pick(PROOF_LABEL[proofModal])}</dd>
            <dt>{tr('Dicek ke', 'Checked at')}</dt><dd>{pick(PROOF_SOURCE[proofModal])}</dd>
            <dt>{tr('Waktu', 'Time')}</dt><dd>{fmtDateTime(p.proofs[proofModal].checkedAt || p.proofs[proofModal].uploadedAt)}</dd>
            <dt>Hash</dt><dd><code className="hashfull">{p.proofs[proofModal].hash}</code></dd>
            <dt>{tr('Jaringan', 'Network')}</dt><dd>Stellar · {tr('dikumpulkan per jam (Merkle root)', 'batched hourly (Merkle root)')}</dd>
          </dl>
          <div className="okline"><Icon name="check" size={18} stroke={2.4} />{tr('Cocok dengan catatan on-chain', 'Matches the on-chain record')}</div>
          <p className="muted small">{tr('Data pribadi Anda tidak pernah ditulis ke blockchain. Yang tercatat hanya hash dan ID samaran.', 'Your personal data is never written to the blockchain. Only hashes and a pseudonymous ID are recorded.')}</p>
          <button className="btn btn--outline" onClick={() => toast(tr('Di versi asli, ini membuka Stellar explorer', 'In the real product this opens the Stellar explorer'))}><Icon name="link" size={16} />{tr('Buka di explorer', 'Open in explorer')}</button>
        </Modal>
      )}

      {shareOpen && <ShareModal pilgrim={p} onClose={() => setShareOpen(false)} onAdd={(m) => { dispatch({ type: 'addFamily', pilgrimId: p.id, member: m }); toast(tr('Keluarga ditambahkan', 'Family member added')) }} />}

      {reportOpen && (
        <Modal title={tr('Laporkan data yang tidak cocok', 'Report mismatched data')} onClose={() => setReportOpen(false)}>
          <form className="stack" onSubmit={(e) => { e.preventDefault(); setReportOpen(false); toast(tr('Laporan terkirim ke tim verifikasi', 'Report sent to the verification team')) }}>
            <label className="field">
              <span>{tr('Bagian yang salah', 'What is wrong')}</span>
              <select id="report-part" defaultValue="ticket">
                {PROOF_TYPES.map((t) => <option key={t} value={t}>{pick(PROOF_LABEL[t])}</option>)}
                <option value="other">{tr('Lainnya', 'Other')}</option>
              </select>
            </label>
            <label className="field">
              <span>{tr('Ceritakan singkat', 'Describe briefly')}</span>
              <textarea id="report-text" rows="4" required placeholder={tr('Contoh: nama saya di tiket tertulis SITI AMINA, di paspor SITI AMINAH', 'Example: my ticket says SITI AMINA, my passport says SITI AMINAH')} />
            </label>
            <PillButton type="submit" className="pill--block" icon="flag">{tr('Kirim laporan', 'Send report')}</PillButton>
          </form>
        </Modal>
      )}
    </div>
  )
}

function ShareModal({ pilgrim, onClose, onAdd }) {
  const { tr } = useLang()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [rel, setRel] = useState('anak')
  const link = `bayyinah.id/s/${pilgrim.token}`
  const msg = tr(
    `Assalamu'alaikum. Status pemesanan umrah ${pilgrim.name} bisa dicek di ${link}`,
    `Assalamu'alaikum. ${pilgrim.name}'s umrah booking status can be checked at ${link}`
  )
  return (
    <Modal title={tr('Bagikan ke keluarga', 'Share with family')} onClose={onClose}>
      <div className="wapreview">
        <small>{tr('Pratinjau pesan WhatsApp', 'WhatsApp message preview')}</small>
        <p>{msg}</p>
      </div>
      <button className="btn btn--outline" onClick={() => { navigator.clipboard?.writeText(msg).catch(() => {}); }}>
        <Icon name="copy" size={16} />{tr('Salin pesan', 'Copy message')}
      </button>
      <hr />
      <form className="stack" onSubmit={(e) => {
        e.preventDefault()
        onAdd({ name, phone: phone.slice(0, 4) + '****' + phone.slice(-4), relation: rel === 'anak' ? { id: 'Anak', en: 'Child' } : rel === 'pasangan' ? { id: 'Pasangan', en: 'Spouse' } : { id: 'Kerabat', en: 'Relative' } })
        onClose()
      }}>
        <h4>{tr('Kirim kabar otomatis ke keluarga', 'Send automatic updates to family')}</h4>
        <p className="muted small">{tr('Mereka mendapat pesan saat bukti terverifikasi atau terlambat.', 'They get a message when a proof is verified or overdue.')}</p>
        <div className="row2">
          <label className="field"><span>{tr('Nama', 'Name')}</span><input id="fam-name" required value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>{tr('Hubungan', 'Relation')}</span>
            <select id="fam-rel" value={rel} onChange={(e) => setRel(e.target.value)}>
              <option value="anak">{tr('Anak', 'Child')}</option>
              <option value="pasangan">{tr('Pasangan', 'Spouse')}</option>
              <option value="kerabat">{tr('Kerabat', 'Relative')}</option>
            </select>
          </label>
        </div>
        <label className="field"><span>{tr('Nomor WhatsApp', 'WhatsApp number')}</span><input id="fam-phone" required inputMode="tel" minLength={9} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812 xxxx xxxx" /></label>
        <PillButton type="submit" className="pill--block" icon="plus">{tr('Tambahkan', 'Add')}</PillButton>
      </form>
    </Modal>
  )
}
