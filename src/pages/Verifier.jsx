import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { HashLine, LoadState, PillButton, StatusPill } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, deadlineOf, daysBetween } from '../lib/store'
import { api, useResource } from '../lib/api'
import { PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES, REJECT_REASONS, TODAY } from '../lib/data'

export default function Verifier() {
  const { tr, pick, fmtDate, fmtDateTime } = useLang()
  const { toast } = useStore()
  const queueRes = useResource(() => api('/verifier/queue', { auth: 'staff' }), [])
  const auditRes = useResource(() => api('/verifier/audit', { auth: 'staff' }), [])
  const batchRes = useResource(() => api('/verifier/batches', { auth: 'staff' }), [])
  const regRes = useResource(() => api('/verifier/registrations', { auth: 'staff' }), [])
  const [filter, setFilter] = useState('all')
  const [selKey, setSelKey] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState(0)
  const [busy, setBusy] = useState(false)

  const queue = queueRes.data || []
  const audit = auditRes.data || []
  const items = queue.filter((q) => filter === 'all' || q.type === filter)
  const keyOf = (q) => q.pilgrim.id + ':' + q.type
  const sel = items.find((q) => keyOf(q) === selKey) || items[0]
  const ageHours = (q) => Math.max(1, Math.round((Date.now() - new Date(q.proof.uploadedAt)) / 3600000))

  const decide = async (ok) => {
    setBusy(true)
    try {
      await api('/verifier/review', { method: 'POST', auth: 'staff', body: { pilgrimId: sel.pilgrim.id, type: sel.type, ok, reasonIndex: ok ? undefined : reason } })
      toast(ok ? tr('Bukti terverifikasi. Catatannya masuk batch on-chain berikutnya.', 'Proof verified. Its record joins the next on-chain batch.') : tr('Bukti ditolak, dikembalikan ke PPIU', 'Proof rejected and returned to the agency'))
      setRejecting(false)
      setSelKey(null)
      queueRes.reload()
      auditRes.reload()
      batchRes.reload()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
  }

  const reviewRegistration = async (reg, approve) => {
    setBusy(true)
    try {
      await api('/verifier/registrations/' + reg.id, { method: 'POST', auth: 'staff', body: { approve } })
      toast(approve
        ? tr(`${reg.name} disetujui. Akunnya sekarang bisa masuk.`, `${reg.name} approved. Its account can now sign in.`)
        : tr(`Pendaftaran ${reg.name} ditolak.`, `${reg.name}'s registration was rejected.`))
      regRes.reload()
      batchRes.reload()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
  }

  const anchorNow = async () => {
    setBusy(true)
    try {
      const r = await api('/verifier/batches/anchor', { method: 'POST', auth: 'staff' })
      if (!r.batch) toast(tr('Tidak ada catatan baru untuk ditulis', 'No new records to write'))
      else if (r.batch.status === 'failed') toast(tr('Gagal menulis ke chain: ', 'Failed to write on-chain: ') + r.batch.error)
      else toast(tr(`Batch #${r.batch.id} berisi ${r.batch.count} catatan sudah ditulis`, `Batch #${r.batch.id} with ${r.batch.count} records written`))
      batchRes.reload()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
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
        <div><span>{tr('Di antrean', 'In queue')}</span><b>{queue.length}</b><small>{tr('semua jenis', 'all types')}</small></div>
        <div className={queue.some((q) => ageHours(q) > 48) ? 'kpi--warn' : ''}><span>{tr('Lewat 48 jam', 'Over 48 hours')}</span><b>{queue.filter((q) => ageHours(q) > 48).length}</b><small>{tr('perlu diprioritaskan', 'prioritise these')}</small></div>
        <div><span>{tr('Keputusan terakhir', 'Recent decisions')}</span><b>{audit.length}</b><small>{audit.filter((a) => a.status === 'rejected').length} {tr('ditolak', 'rejected')}</small></div>
        <div><span>{tr('Catatan menunggu batch', 'Records awaiting batch')}</span><b>{batchRes.data?.pending ?? '—'}</b><small>{batchRes.data?.chain.network || tr('mode lokal', 'local mode')}</small></div>
      </div>

      {regRes.data?.length > 0 && (
        <section className="panel">
          <div className="panel__head">
            <h2>{tr('Pendaftaran travel', 'Agency registrations')} ({regRes.data.length})</h2>
            <p className="muted small">{tr('Cocokkan nomor izin ke daftar resmi PPIU Kemenhaj sebelum menyetujui.', 'Match the license number with the official ministry PPIU list before approving.')}</p>
          </div>
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th>{tr('Travel', 'Agency')}</th><th>{tr('Nomor izin', 'License')}</th><th>{tr('Penanggung jawab', 'Person in charge')}</th><th>{tr('Daftar', 'Registered')}</th><th /></tr></thead>
              <tbody>
                {regRes.data.map((reg) => (
                  <tr key={reg.id}>
                    <td><b>{reg.name}</b><small className="muted block">{reg.city}{reg.since ? ` · ${tr('berdiri', 'founded')} ${reg.since}` : ''}</small></td>
                    <td><code>{reg.license}</code></td>
                    <td>{reg.picName}<small className="muted block">{reg.email} · {reg.phone}</small></td>
                    <td>{fmtDate(reg.createdAt)}</td>
                    <td className="rowactions">
                      <PillButton icon="check" disabled={busy} onClick={() => reviewRegistration(reg, true)}>{tr('Setujui', 'Approve')}</PillButton>
                      <button className="linkbtn" disabled={busy} onClick={() => reviewRegistration(reg, false)}>{tr('Tolak', 'Reject')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="chips">
        <button className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>{tr('Semua', 'All')}</button>
        {PROOF_TYPES.map((t) => <button key={t} className={filter === t ? 'is-on' : ''} onClick={() => setFilter(t)}>{pick(PROOF_LABEL[t])}</button>)}
      </div>

      <LoadState res={queueRes}>
        <div className="console">
          <div className="console__list">
            {items.length === 0 && (
              <div className="empty">
                <Icon name="check" size={28} />
                <h3>{tr('Antrean kosong', 'Queue is empty')}</h3>
                <p>{tr('Bukti baru muncul di sini begitu PPIU mengunggahnya.', 'New proof appears here as soon as an agency uploads it.')}</p>
              </div>
            )}
            {items.map((q) => (
              <button key={keyOf(q)} className={'qitem' + (sel && keyOf(sel) === keyOf(q) ? ' is-on' : '')} onClick={() => { setSelKey(keyOf(q)); setRejecting(false) }}>
                <Icon name={PROOF_ICON[q.type]} size={18} />
                <div>
                  <b>{q.pilgrim.passportName}</b>
                  <small>{pick(PROOF_LABEL[q.type])} · {q.ppiu.name}</small>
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
                  <p className="muted small">{sel.ppiu.name} · {pick(sel.group.name)} · {tr('berangkat', 'departs')} {fmtDate(sel.group.depart)}</p>
                </div>
                <StatusPill status="checking" />
              </div>

              <div className="source">
                <Icon name="link" size={16} />
                <span>{tr('Cek ke', 'Check at')}: <b>{pick(PROOF_SOURCE[sel.type])}</b></span>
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
              <p className="muted small">{tr('Kolom "Di sumber" diisi verifikator setelah membuka situs maskapai atau memindai QR Nusuk. Integrasi otomatis menyusul setelah pilot.', 'The "At source" column is filled in by the verifier after opening the airline site or scanning the Nusuk QR. Automated checks come after the pilot.')}</p>

              <dl className="kv">
                <dt>{tr('Diunggah', 'Uploaded')}</dt><dd>{fmtDateTime(sel.proof.uploadedAt)} · PPIU</dd>
                {sel.proof.fileName && <><dt>File</dt><dd>{sel.proof.fileName}</dd></>}
                <dt>{tr('Batas bukti', 'Proof due')}</dt><dd>{fmtDate(deadlineOf(sel.group, sel.type))} (H-{sel.group.thresholds[sel.type]}, {daysBetween(TODAY, deadlineOf(sel.group, sel.type))} {tr('hari lagi', 'days left')})</dd>
                <dt>{tr('Hash catatan', 'Record hash')}</dt><dd><HashLine hash={sel.proof.hash} /></dd>
              </dl>

              {!rejecting ? (
                <div className="btnrow">
                  <PillButton onClick={() => decide(true)} icon="check" disabled={busy}>{tr('Tandai terverifikasi', 'Mark verified')}</PillButton>
                  <button className="btn btn--danger" onClick={() => setRejecting(true)} disabled={busy}><Icon name="x" size={16} />{tr('Tolak', 'Reject')}</button>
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
                    <button className="btn btn--danger" onClick={() => decide(false)} disabled={busy}><Icon name="x" size={16} />{tr('Tolak bukti', 'Reject proof')}</button>
                    <button className="btn btn--ghost" onClick={() => setRejecting(false)}>{tr('Batal', 'Cancel')}</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </LoadState>

      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>{tr('Batch on-chain', 'On-chain batches')}</h2>
            <p className="muted small">
              {batchRes.data?.chain.mode === 'onchain'
                ? tr(`Catatan dikumpulkan menjadi satu Merkle root dan ditulis ke kontrak di ${batchRes.data.chain.network}.`, `Records are batched into one Merkle root and written to the contract on ${batchRes.data.chain.network}.`)
                : tr('Mode lokal: batch dibuat dan bisa dicek, tapi belum dikirim ke Arbitrum. Isi RPC_URL, ANCHOR_PRIVATE_KEY, dan REGISTRY_ADDRESS di server/.env untuk mengaktifkan.', 'Local mode: batches are built and verifiable but not sent to Arbitrum. Set RPC_URL, ANCHOR_PRIVATE_KEY, and REGISTRY_ADDRESS in server/.env to enable it.')}
            </p>
          </div>
          <button className="btn btn--outline" onClick={anchorNow} disabled={busy || !batchRes.data?.pending}><Icon name="layers" size={16} />{tr('Tulis batch sekarang', 'Write batch now')}</button>
        </div>
        <LoadState res={batchRes}>
          {batchRes.data?.batches.length === 0 ? <p className="muted">{tr('Belum ada batch.', 'No batches yet.')}</p> : (
            <div className="tablewrap">
              <table className="table">
                <thead><tr><th>Batch</th><th>{tr('Catatan', 'Records')}</th><th>Merkle root</th><th>Status</th><th>{tr('Transaksi', 'Transaction')}</th></tr></thead>
                <tbody>
                  {batchRes.data?.batches.map((b) => (
                    <tr key={b.id}>
                      <td>#{b.id}{b.chainBatchId ? <small className="muted block">{tr('on-chain', 'on-chain')} #{b.chainBatchId}</small> : null}</td>
                      <td>{b.count}</td>
                      <td><HashLine hash={b.root} /></td>
                      <td><span className={'status status--' + ({ anchored: 'verified', local: 'waiting', pending: 'checking', failed: 'rejected' }[b.status])}>{{ anchored: tr('Di chain', 'On-chain'), local: tr('Lokal', 'Local'), pending: tr('Dikirim', 'Sending'), failed: tr('Gagal', 'Failed') }[b.status]}</span>{b.error && <small className="muted block">{b.error}</small>}</td>
                      <td>{b.txUrl ? <a className="txlink" href={b.txUrl} target="_blank" rel="noreferrer"><Icon name="link" size={13} />Arbiscan</a> : b.txHash ? <HashLine hash={b.txHash} /> : <span className="muted">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </LoadState>
      </section>

      <section className="panel">
        <h2>{tr('Jejak verifikasi', 'Verification trail')}</h2>
        <p className="muted small">{tr('Siapa memutuskan apa dan kapan. Setiap baris juga tercatat on-chain.', 'Who decided what, and when. Every row is also recorded on-chain.')}</p>
        {audit.length === 0 ? <p className="muted">{tr('Belum ada keputusan.', 'No decisions yet.')}</p> : (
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
    const code = String(pick(q.proof.ref)).split(' · ')[0]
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
    { label: tr('Status QR', 'QR status'), a: tr('Kontrak aktif', 'Contract active'), b: tr('Kontrak aktif', 'Contract active') },
  ]
}
