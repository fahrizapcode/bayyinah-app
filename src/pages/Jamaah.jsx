import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { BackButton, BadgeChip, CopyButton, ShortHash, useShowMore, Disclaimer, HashLine, LoadState, Modal, PillButton, Progress, StatusPill, useConfirm } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, effectiveStatus, deadlineOf, daysBetween } from '../lib/store'
import { api, useResource } from '../lib/api'
import { PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES, STATUS_LABEL, TODAY } from '../lib/data'

/* ---------- 1. Masukkan kode ---------- */
export function JamaahAccess() {
  const { tr } = useLang()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState(params.get('kode') || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const otp = await api('/pilgrim/otp', { method: 'POST', body: { code: code.trim() } })
      navigate('/s/' + otp.token, { state: { otp } })
    } catch (err) {
      setError(err.status === 404
        ? tr('Kode tidak ditemukan. Periksa lagi pesan WhatsApp dari travel Anda.', 'Code not found. Check the WhatsApp message from your agency again.')
        : err.message)
    } finally {
      setBusy(false)
    }
  }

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
              <input id="pilgrim-code" required value={code} onChange={(e) => { setCode(e.target.value); setError('') }} placeholder="BYN-XXXX" autoComplete="off" />
            </label>
            {error && <p className="formerror" role="alert">{error}</p>}
            <PillButton type="submit" className="pill--block" disabled={busy}>{busy ? tr('Mengirim kode…', 'Sending code…') : tr('Kirim kode OTP', 'Send OTP code')}</PillButton>
          </form>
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
  const { setSession } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [otpInfo, setOtpInfo] = useState(location.state?.otp || null)
  const [notFound, setNotFound] = useState(false)
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refs = useRef([])

  const send = async () => {
    setError('')
    try {
      setOtpInfo(await api('/pilgrim/otp', { method: 'POST', body: { code: token } }))
    } catch (err) {
      if (err.status === 404) setNotFound(true)
      else setError(err.message)
    }
  }

  // Dibuka langsung dari tautan WhatsApp: minta kode sekarang (sekali saja per token)
  const requested = useRef(null)
  useEffect(() => {
    if (!otpInfo && requested.current !== token) {
      requested.current = token
      send()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  if (notFound) return <NotFound />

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

  const submit = async (e) => {
    e.preventDefault()
    const otp = digits.join('')
    if (otp.length < 6) return setError(tr('Masukkan 6 angka kode.', 'Enter all 6 digits.'))
    setBusy(true)
    try {
      const s = await api('/pilgrim/session', { method: 'POST', body: { code: token, otp } })
      setSession({ pilgrim: { token: s.token, code: s.pilgrimToken } })
      navigate('/s/' + s.pilgrimToken + '/status', { replace: true })
    } catch (err) {
      setError(err.status === 401 ? tr('Kode salah atau sudah kedaluwarsa.', 'The code is wrong or has expired.') : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page page--narrow">
      <div className="container">
        <div className="authcard">
          <span className="authcard__icon"><Icon name="lock" size={24} /></span>
          <h1>{tr('Masukkan kode OTP', 'Enter the OTP code')}</h1>
          <p>
            {otpInfo
              ? <>{tr('Kami mengirim 6 angka ke WhatsApp', 'We sent 6 digits to WhatsApp')} <b>{otpInfo.phone}</b>. {tr('Kode berlaku 5 menit.', 'The code is valid for 5 minutes.')}</>
              : tr('Mengirim kode…', 'Sending code…')}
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
            <PillButton type="submit" className="pill--block" disabled={busy}>{tr('Buka status saya', 'Open my status')}</PillButton>
          </form>
          {otpInfo?.demoCode && (
            <div className="samples">
              <small>{tr('Mode demo: kode yang dikirim ke WhatsApp', 'Demo mode: the code sent to WhatsApp')}</small>
              <button type="button" onClick={() => setDigits(otpInfo.demoCode.split(''))}><b>{otpInfo.demoCode}</b> {tr('isi otomatis', 'autofill')}</button>
            </div>
          )}
          <button type="button" className="linkbtn" onClick={send}>{tr('Kirim ulang kode', 'Resend code')}</button>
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

// Dibuka jamaah sendiri (setelah OTP)
export function JamaahStatus() {
  const { token } = useParams()
  const { session } = useStore()
  const mine = session.pilgrim && session.pilgrim.code?.toLowerCase() === token.toLowerCase()
  const res = useResource(() => api('/pilgrim/me', { auth: 'pilgrim' }), [token, mine])
  if (!mine || res.error?.status === 401) return <Navigate to={'/s/' + token} replace />
  return (
    <div className="page page--status">
      <div className="container container--status">
        <LoadState res={res}>{res.data && <StatusView data={res.data} onChange={res.setData} editable />}</LoadState>
      </div>
    </div>
  )
}

// Dibuka PPIU dari dasbor: "lihat sebagai jamaah"
export function PpiuPilgrimView() {
  const { id } = useParams()
  const { tr } = useLang()
  const res = useResource(() => api('/ppiu/pilgrims/' + id, { auth: 'staff' }), [id])
  return (
    <div className="appage">
      <div className="titled titled--note">
        <BackButton to={res.data ? '/mitra/grup/' + res.data.group.id : '/mitra'} label={tr('Kembali ke grup', 'Back to group')} />
        <p className="viewas"><Icon name="users" size={16} />{tr('Pratinjau: ini yang dilihat jamaah di halaman statusnya.', 'Preview: this is what the pilgrim sees on their status page.')}</p>
      </div>
      <div className="page--status viewas__body">
        <LoadState res={res}>{res.data && <StatusView data={res.data} />}</LoadState>
      </div>
    </div>
  )
}

function StatusView({ data, onChange, editable }) {
  const { tr, pick, fmtDate, fmtDateTime, fmtMoney } = useLang()
  const { toast } = useStore()
  const { pilgrim: p, group: g, ppiu } = data
  const [recordHash, setRecordHash] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const left = daysBetween(TODAY, g.depart)
  const statuses = PROOF_TYPES.map((t) => effectiveStatus(p.proofs[t], g, t))
  const verified = statuses.filter((s) => s === 'verified').length
  const late = statuses.filter((s) => s === 'late').length

  // Linimasa: kejadian yang sudah terjadi + batas waktu yang akan datang
  const upcoming = PROOF_TYPES.filter((t) => p.proofs[t].status !== 'verified').map((t) => ({ at: deadlineOf(g, t), type: t, status: 'deadline' }))
  const timeline = [...p.events, ...upcoming, { at: g.depart, status: 'depart' }].sort((a, b) => b.at.localeCompare(a.at))
  const [timelineShown, timelineMore] = useShowMore(timeline, 10)
  const summaryTone = late ? 'late' : verified === 4 ? 'verified' : 'checking'

  return (
    <>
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
              <p>
                {tr('Travel belum mengunggah bukti sampai batas waktunya. Tanyakan langsung ke travel Anda.', 'Your agency has not uploaded proof by the deadline. Ask your agency directly.')}{' '}
                {p.family.length > 0
                  ? tr('Kami juga sudah memberi tahu keluarga Anda.', 'We have also notified your family.')
                  : tr('Tambahkan keluarga di bawah agar mereka ikut mendapat kabar.', 'Add family members below so they get updates too.')}
              </p>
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
            <b>{left > 0 ? tr(`${left} hari lagi`, `${left} days to go`) : left === 0 ? tr('Berangkat hari ini', 'Departs today') : tr('Sudah berangkat', 'Departed')}</b>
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
              <div className="bigproof__art" aria-hidden="true"><img src={`/images/proof-${t}.webp`} alt="" width="900" height="560" loading="lazy" /></div>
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
                <button className="bigproof__check" onClick={() => setRecordHash({ hash: pr.hash, type: t })}>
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
            {timelineShown.map((e, i) => {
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
                        {e.status === 'late' && <>{pick(PROOF_LABEL[e.type])}: {tr('lewat batas waktu, peringatan dikirim', 'past its deadline, warning sent')}</>}
                      </b>
                      <small>{e.at.includes('T') ? fmtDateTime(e.at) : fmtDate(e.at)}</small>
                    </div>
                    {e.reason && <p>{pick(e.reason)}</p>}
                    {e.by && <small className="muted">{tr('oleh', 'by')} {e.by}</small>}
                    {e.hash && <button className="hashbtn" onClick={() => setRecordHash({ hash: e.hash, type: e.type })} title={tr('Cek keaslian', 'Verify record')}><HashLine hash={e.hash} /></button>}
                  </div>
                </li>
              )
            })}
          </ol>
          {timelineMore}
        </section>

        <div className="stack">
          <section className="panel">
            <h2>{tr('Setoran', 'Payments')}</h2>
            <div className="money">
              <b>{fmtMoney(p.paid)}</b>
              {g.price > 0 && <span>{tr('dari', 'of')} {fmtMoney(g.price)}</span>}
            </div>
            {g.price > 0 ? <Progress value={p.paid} total={g.price} tone="gold" /> : <p className="muted small">{tr('Travel belum mengisi harga paket.', 'The agency has not entered the package price yet.')}</p>}
            {p.deposits?.length > 0 ? (
              <ul className="depositlist">
                {p.deposits.map((d) => (
                  <li key={d.id}>
                    <span>{fmtDate(d.paidOn)}</span>
                    <b>{fmtMoney(d.amount)}</b>
                    <button className="hashbtn" onClick={() => setRecordHash({ hash: d.hash })} title={tr('Cek keaslian', 'Verify record')}><HashLine hash={d.hash} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="muted small">{tr('Belum ada setoran yang dicatat travel.', 'The agency has not recorded any deposit yet.')}</p>}
            <p className="muted small">{tr('Dari bukti setoran ke rekening penampungan PPIU. Bayyinah tidak menerima atau menyimpan uang Anda.', "From deposit receipts into the agency's escrow account. Bayyinah never receives or holds your money.")}</p>
          </section>

          <section className="panel">
            <h2>{tr('Keluarga yang ikut memantau', 'Family following along')}</h2>
            {p.family.length === 0 && <p className="muted">{tr('Belum ada. Tambahkan anak atau kerabat agar mereka dapat kabar lewat WhatsApp.', 'Nobody yet. Add a child or relative so they get updates on WhatsApp.')}</p>}
            <ul className="family">
              {p.family.map((f, i) => (
                <li key={i}><span className="app__avatar">{f.name[0]}</span><div><b>{f.name}</b><small>{pick(f.relation)} · {f.phone}</small></div><Icon name="bell" size={16} /></li>
              ))}
            </ul>
            {editable && <button className="btn btn--outline" onClick={() => setShareOpen(true)}><Icon name="whatsapp" size={18} />{tr('Bagikan ke keluarga', 'Share with family')}</button>}
          </section>

          {editable && (
            <section className="panel panel--soft">
              <h2>{tr('Ada data yang salah?', 'Something wrong?')}</h2>
              <p className="muted">{tr('Misalnya nama berbeda dengan paspor atau tanggal tidak sesuai.', 'For example, the name differs from your passport or the dates are wrong.')}</p>
              <button className="btn btn--outline" onClick={() => setReportOpen(true)}><Icon name="flag" size={18} />{tr('Laporkan', 'Report it')}</button>
            </section>
          )}
        </div>
      </div>

      <Disclaimer />

      {recordHash && <RecordModal hash={recordHash.hash} type={recordHash.type} onClose={() => setRecordHash(null)} />}

      {shareOpen && (
        <ShareModal pilgrim={p} onClose={() => setShareOpen(false)}
          onAdd={async (member) => {
            onChange(await api('/pilgrim/me/family', { method: 'POST', auth: 'pilgrim', body: member }))
            toast(tr('Keluarga ditambahkan', 'Family member added'))
          }} />
      )}

      {reportOpen && <ReportModal onClose={() => setReportOpen(false)} onSent={() => toast(tr('Laporan terkirim ke tim verifikasi', 'Report sent to the verification team'))} />}
    </>
  )
}

function RecordModal({ hash, type, onClose }) {
  const { tr, pick, fmtDateTime } = useLang()
  const res = useResource(() => api('/records/' + hash), [hash])
  const r = res.data
  return (
    <Modal title={tr('Cek keaslian catatan', 'Verify the record')} onClose={onClose}>
      <LoadState res={res}>
        {r && (
          <>
            {r.status === 'pending' && <div className="okline okline--wait"><Icon name="clock" size={18} />{tr('Menunggu batch berikutnya untuk ditulis ke blockchain', 'Waiting for the next batch to be written on-chain')}</div>}
            {r.status === 'local' && r.matchesRoot && <div className="okline"><Icon name="check" size={18} stroke={2.4} />{tr('Cocok dengan Merkle root batch', 'Matches the batch Merkle root')}</div>}
            {r.status === 'anchored' && r.onChain === true && <div className="okline"><Icon name="check" size={18} stroke={2.4} />{tr(`Dicek langsung ke kontrak di ${r.chain.network}: cocok`, `Checked directly against the contract on ${r.chain.network}: match`)}</div>}
            {r.status === 'anchored' && r.onChain == null && r.matchesRoot && <div className="okline okline--wait"><Icon name="clock" size={18} />{tr('Cocok dengan Merkle root batch. Kontrak tidak bisa dicek sekarang, coba lagi nanti.', 'Matches the batch Merkle root. The contract cannot be checked right now, try again later.')}</div>}
            {r.status === 'anchored' && r.onChain === false &&<div className="okline okline--bad"><Icon name="alert" size={18} />{tr('Tidak cocok dengan catatan on-chain', 'Does not match the on-chain record')}</div>}
            <dl className="kv">
              {type && <><dt>{tr('Bukti', 'Proof')}</dt><dd>{pick(PROOF_LABEL[type])}</dd></>}
              {type && <><dt>{tr('Dicek ke', 'Checked at')}</dt><dd>{pick(PROOF_SOURCE[type])}</dd></>}
              <dt>{tr('Waktu', 'Time')}</dt><dd>{fmtDateTime(r.createdAt)}</dd>
              <dt>Hash</dt><dd><ShortHash hash={r.hash} /></dd>
              {r.batch && <><dt>Batch</dt><dd>#{r.batch.chainBatchId ?? r.batch.id} · {r.batch.count} {tr('catatan', 'records')} · {tr('bukti Merkle', 'Merkle proof')} {r.proof.length} {tr('langkah', 'steps')}</dd></>}
              {r.batch && <><dt>Merkle root</dt><dd><ShortHash hash={r.batch.root} /></dd></>}
              <dt>{tr('Jaringan', 'Network')}</dt><dd>{r.chain?.network || (r.chain?.mode === 'unreachable'
                ? tr('Node blockchain sedang tidak terhubung', 'The blockchain node is not reachable right now')
                : tr('Mode lokal (belum dikirim ke blockchain)', 'Local mode (not sent to the blockchain yet)'))}</dd>
            </dl>
            {r.txUrl && <a className="btn btn--outline" href={r.txUrl} target="_blank" rel="noreferrer"><Icon name="link" size={16} />{tr('Lihat di block explorer', 'View on block explorer')}</a>}
            <details className="explain">
              <summary>{tr('Apa ini?', 'What is this?')}<Icon name="chevron" size={16} stroke={2.2} /></summary>
              <p>{tr('Setiap bukti dan perubahan status dicatat sebagai sidik digital (hash). Hash dikumpulkan per jam menjadi satu Merkle root dan ditulis ke blockchain Base, sehingga tidak ada yang bisa mengubahnya diam-diam.', 'Every proof and status change is recorded as a digital fingerprint (hash). Hashes are batched hourly into one Merkle root and written to the Base blockchain, so nobody can quietly change them.')}</p>
              <p>{tr('Data pribadi Anda tidak pernah ditulis ke blockchain. Yang tercatat hanya hash dan ID samaran.', 'Your personal data is never written to the blockchain. Only hashes and a pseudonymous ID are recorded.')}</p>
            </details>
          </>
        )}
      </LoadState>
    </Modal>
  )
}

function ShareModal({ pilgrim, onClose, onAdd }) {
  const { tr } = useLang()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [rel, setRel] = useState('anak')
  const [error, setError] = useState('')
  const link = `bayyinah.id/s/${pilgrim.token}`
  const msg = tr(
    `Assalamu'alaikum. Status pemesanan umrah ${pilgrim.name} bisa dicek di ${link}`,
    `Assalamu'alaikum. ${pilgrim.name}'s umrah booking status can be checked at ${link}`
  )
  const relation = { anak: { id: 'Anak', en: 'Child' }, pasangan: { id: 'Pasangan', en: 'Spouse' }, kerabat: { id: 'Kerabat', en: 'Relative' } }[rel]
  return (
    <Modal title={tr('Bagikan ke keluarga', 'Share with family')} onClose={onClose}>
      <div className="wapreview">
        <small>{tr('Pratinjau pesan WhatsApp', 'WhatsApp message preview')}</small>
        <p>{msg}</p>
      </div>
      <CopyButton text={msg} label={tr('Salin pesan', 'Copy message')} />
      <hr />
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault()
        try {
          await onAdd({ name, phone, relation })
          onClose()
        } catch (err) {
          setError(err.message)
        }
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
        {error && <p className="formerror" role="alert">{error}</p>}
        <PillButton type="submit" className="pill--block" icon="plus">{tr('Tambahkan', 'Add')}</PillButton>
      </form>
    </Modal>
  )
}

function ReportModal({ onClose, onSent }) {
  const { tr, pick } = useLang()
  const [part, setPart] = useState('ticket')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [confirm, confirmDialog] = useConfirm()
  return (
    <Modal title={tr('Laporkan data yang tidak cocok', 'Report mismatched data')} onClose={onClose}>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault()
        const sure = await confirm({
          title: tr('Kirim laporan ini?', 'Send this report?'),
          message: tr('Laporan dikirim ke tim verifikasi Bayyinah, lalu dicek ke sumber aslinya.', 'The report goes to the Bayyinah verification team, who check it at the source.'),
          details: [
            [tr('Bagian', 'Part'), part === 'other' ? tr('Lainnya', 'Other') : pick(PROOF_LABEL[part])],
            [tr('Laporan', 'Report'), text],
          ],
          confirmLabel: tr('Ya, kirim laporan', 'Yes, send report'),
        })
        if (!sure) return
        try {
          await api('/pilgrim/me/reports', { method: 'POST', auth: 'pilgrim', body: { part, text } })
          onSent()
          onClose()
        } catch (err) {
          setError(err.message)
        }
      }}>
        <label className="field">
          <span>{tr('Bagian yang salah', 'What is wrong')}</span>
          <select id="report-part" value={part} onChange={(e) => setPart(e.target.value)}>
            {PROOF_TYPES.map((t) => <option key={t} value={t}>{pick(PROOF_LABEL[t])}</option>)}
            <option value="other">{tr('Lainnya', 'Other')}</option>
          </select>
        </label>
        <label className="field">
          <span>{tr('Ceritakan singkat', 'Describe briefly')}</span>
          <textarea id="report-text" rows="4" required minLength={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={tr('Contoh: nama saya di tiket tertulis SITI AMINA, di paspor SITI AMINAH', 'Example: my ticket says SITI AMINA, my passport says SITI AMINAH')} />
        </label>
        {error && <p className="formerror" role="alert">{error}</p>}
        <PillButton type="submit" className="pill--block" icon="flag">{tr('Kirim laporan', 'Send report')}</PillButton>
      </form>
      {confirmDialog}
    </Modal>
  )
}
