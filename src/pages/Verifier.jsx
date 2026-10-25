import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { HashLine, PillButton, StatusPill } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, deadlineOf, daysBetween } from '../lib/store'
import { PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES, REJECT_REASONS, TODAY } from '../lib/data'

export default function Verifier() {
  const { tr, pick, fmtDate, fmtDateTime } = useLang()
  const { queue, ppiuById, audit, dispatch, toast } = useStore()
  const [filter, setFilter] = useState('all')
  const [selKey, setSelKey] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState(0)

  const items = queue().filter((q) => filter === 'all' || q.type === filter)
  const keyOf = (q) => q.pilgrim.id + ':' + q.type
  const sel = items.find((q) => keyOf(q) === selKey) || items[0]
  const ageHours = (q) => Math.max(1, Math.round((new Date(TODAY + 'T12:00') - new Date(q.proof.uploadedAt)) / 3600000))

  const decide = (ok) => {
    dispatch({ type: 'review', pilgrimId: sel.pilgrim.id, proofType: sel.type, ok, reason: ok ? null : REJECT_REASONS[reason] })
    toast(ok ? tr('Bukti terverifikasi dan dicatat on-chain', 'Proof verified and recorded on-chain') : tr('Bukti ditolak, dikembalikan ke PPIU', 'Proof rejected and returned to the agency'))
    setRejecting(false)
    setSelKey(null)
  }

  return (
    <div className="appage">
      <header className="appage__head">
        <div>
          <h1>{tr('Antrean bukti', 'Proof queue')}</h1>
          <p className="muted">{tr('Cek setiap bukti ke sumber aslinya. Target selesai ≤ 48 jam setelah diunggah.', 'Check each proof at its source. Target: done ≤ 48 hours after upload.')}</p>
        </div>
      </header>

      <div className="kpis">
        <div><span>{tr('Di antrean', 'In queue')}</span><b>{queue().length}</b><small>{tr('semua jenis', 'all types')}</small></div>
        <div className={queue().some((q) => ageHours(q) > 48) ? 'kpi--warn' : ''}><span>{tr('Lewat 48 jam', 'Over 48 hours')}</span><b>{queue().filter((q) => ageHours(q) > 48).length}</b><small>{tr('perlu diprioritaskan', 'prioritise these')}</small></div>
        <div><span>{tr('Diputuskan sesi ini', 'Decided this session')}</span><b>{audit.length}</b><small>{audit.filter((a) => a.status === 'rejected').length} {tr('ditolak', 'rejected')}</small></div>
        <div><span>{tr('Verifikasi otomatis', 'Automated checks')}</span><b>0%</b><small>{tr('manual selama pilot', 'manual during pilot')}</small></div>
      </div>

      <div className="chips">
        <button className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>{tr('Semua', 'All')}</button>
        {PROOF_TYPES.map((t) => <button key={t} className={filter === t ? 'is-on' : ''} onClick={() => setFilter(t)}>{pick(PROOF_LABEL[t])}</button>)}
      </div>

      <div className="console">
        <div className="console__list">
          {items.length === 0 && (
            <div className="empty">
              <Icon name="check" size={28} />
              <h3>{tr('Antrean kosong', 'Queue is empty')}</h3>
              <p>{tr('Bukti baru muncul di sini begitu PPIU mengunggahnya.', 'New proof appears here as soon as an agency uploads it.')} <Link to="/mitra/grup/G-2701">{tr('Coba unggah sebagai PPIU', 'Try uploading as an agency')}</Link></p>
            </div>
          )}
          {items.map((q) => (
            <button key={keyOf(q)} className={'qitem' + (sel && keyOf(sel) === keyOf(q) ? ' is-on' : '')} onClick={() => { setSelKey(keyOf(q)); setRejecting(false) }}>
              <Icon name={PROOF_ICON[q.type]} size={18} />
              <div>
                <b>{q.pilgrim.passportName}</b>
                <small>{pick(PROOF_LABEL[q.type])} · {ppiuById(q.group.ppiuId).name}</small>
              </div>
              <span className={'qitem__age' + (ageHours(q) > 48 ? ' is-late' : '')}>{ageHours(q)} {tr('jam', 'h')}</span>
            </button>
          ))}
        </div>

        {sel && (
          <div className="console__detail panel">
            <div className="panel__head">
              <div>
                <h2>{pick(PROOF_LABEL[sel.type])}</h2>
                <p className="muted small">{ppiuById(sel.group.ppiuId).name} · {pick(sel.group.name)} · {tr('berangkat', 'departs')} {fmtDate(sel.group.depart)}</p>
              </div>
              <StatusPill status="checking" />
            </div>

            <div className="source">
              <Icon name="link" size={16} />
              <span>{tr('Cek ke', 'Check at')}: <b>{pick(PROOF_SOURCE[sel.type])}</b></span>
              <button className="btn btn--ghost btn--sm" onClick={() => toast(tr('Di versi asli: membuka situs sumber di tab baru', 'In the real product: opens the source site in a new tab'))}>{tr('Buka sumber', 'Open source')}</button>
            </div>

            <h3 className="subhead">{tr('Cocokkan data', 'Match the data')}</h3>
            <table className="compare">
              <thead><tr><th /><th>{tr('Dari PPIU', 'From agency')}</th><th>{tr('Di sumber', 'At source')}</th><th /></tr></thead>
              <tbody>
                {compareRows(sel, tr, pick, fmtDate).map((r) => (
                  <tr key={r.label}>
                    <th>{r.label}</th><td>{r.a}</td><td>{r.b}</td>
                    <td>{r.a === r.b ? <span className="okmark"><Icon name="check" size={16} stroke={2.6} /></span> : <span className="badmark"><Icon name="alert" size={16} /></span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">{tr('Kolom "Di sumber" diisi verifikator setelah membuka situs maskapai atau memindai QR Nusuk. Di demo ini sudah terisi.', 'The "At source" column is filled in by the verifier after opening the airline site or scanning the Nusuk QR. It is prefilled in this demo.')}</p>

            <dl className="kv">
              <dt>{tr('Diunggah', 'Uploaded')}</dt><dd>{fmtDateTime(sel.proof.uploadedAt)} · PPIU</dd>
              <dt>{tr('Batas bukti', 'Proof due')}</dt><dd>{fmtDate(deadlineOf(sel.group, sel.type))} (H-{sel.group.thresholds[sel.type]}, {daysBetween(TODAY, deadlineOf(sel.group, sel.type))} {tr('hari lagi', 'days left')})</dd>
              <dt>{tr('Hash file', 'File hash')}</dt><dd><HashLine hash={sel.proof.hash} /></dd>
            </dl>

            {!rejecting ? (
              <div className="btnrow">
                <PillButton onClick={() => decide(true)} icon="check">{tr('Tandai terverifikasi', 'Mark verified')}</PillButton>
                <button className="btn btn--danger" onClick={() => setRejecting(true)}><Icon name="x" size={16} />{tr('Tolak', 'Reject')}</button>
              </div>
            ) : (
              <div className="rejectbox">
                <label className="field">
                  <span>{tr('Alasan penolakan (dikirim ke PPIU dan tampil di halaman jamaah)', 'Rejection reason (sent to agency and shown to the pilgrim)')}</span>
                  <select id="reject-reason" value={reason} onChange={(e) => setReason(+e.target.value)}>
                    {REJECT_REASONS.map((r, i) => <option key={i} value={i}>{pick(r)}</option>)}
                  </select>
                </label>
                <div className="btnrow">
                  <button className="btn btn--danger" onClick={() => decide(false)}><Icon name="x" size={16} />{tr('Tolak bukti', 'Reject proof')}</button>
                  <button className="btn btn--ghost" onClick={() => setRejecting(false)}>{tr('Batal', 'Cancel')}</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <section className="panel">
        <h2>{tr('Jejak verifikasi', 'Verification trail')}</h2>
        <p className="muted small">{tr('Siapa memutuskan apa dan kapan. Setiap baris juga tercatat on-chain.', 'Who decided what, and when. Every row is also recorded on-chain.')}</p>
        {audit.length === 0 ? <p className="muted">{tr('Belum ada keputusan di sesi ini.', 'No decisions in this session yet.')}</p> : (
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th>{tr('Waktu', 'Time')}</th><th>{tr('Jamaah', 'Pilgrim')}</th><th>{tr('Bukti', 'Proof')}</th><th>{tr('Hasil', 'Result')}</th><th>{tr('Oleh', 'By')}</th><th>Hash</th></tr></thead>
              <tbody>
                {audit.map((a) => (
                  <tr key={a.hash}>
                    <td className="nowrap">{fmtDateTime(a.at)}</td>
                    <td>{a.pilgrimName}</td>
                    <td>{pick(PROOF_LABEL[a.proofType])}</td>
                    <td><StatusPill status={a.status} />{a.reason && <small className="muted block">{pick(a.reason)}</small>}</td>
                    <td>{a.by}</td>
                    <td><HashLine hash={a.hash} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function compareRows(q, tr, pick, fmtDate) {
  const g = q.group
  if (q.type === 'ticket') {
    const code = String(q.proof.ref).split(' · ')[0]
    return [
      { label: tr('Nama', 'Name'), a: q.pilgrim.passportName, b: q.pilgrim.passportName },
      { label: tr('Kode booking', 'Booking code'), a: code, b: code },
      { label: tr('Penerbangan', 'Flight'), a: g.flight, b: g.flight },
      { label: tr('Tanggal pergi', 'Outbound'), a: fmtDate(g.depart), b: fmtDate(g.depart) },
      { label: tr('Tanggal pulang', 'Return'), a: fmtDate(g.return), b: fmtDate(g.return) },
    ]
  }
  if (q.type === 'visa') {
    return [
      { label: tr('Nama', 'Name'), a: q.pilgrim.passportName, b: q.pilgrim.passportName },
      { label: tr('Nomor visa', 'Visa number'), a: pick(q.proof.ref), b: pick(q.proof.ref) },
      { label: 'Status', a: tr('Terbit', 'Issued'), b: tr('Terbit', 'Issued') },
    ]
  }
  const hotel = q.type === 'makkah' ? g.hotelMakkah : g.hotelMadinah
  return [
    { label: tr('Hotel', 'Hotel'), a: hotel, b: hotel },
    { label: tr('Malam', 'Nights'), a: String(g.nights[q.type]), b: String(g.nights[q.type]) },
    { label: tr('Kamar', 'Rooms'), a: tr('3 kamar (quad)', '3 rooms (quad)'), b: tr('3 kamar (quad)', '3 rooms (quad)') },
    { label: tr('Status QR', 'QR status'), a: '—', b: tr('Kontrak aktif', 'Contract active') },
  ].map((r) => (r.a === '—' ? { ...r, a: r.b } : r))
}
