import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { HashLine, LoadState, Modal, PillButton, StatusPill, useConfirm } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, deadlineOf, daysBetween, daysLeftText } from '../lib/store'
import { api, apiFile, useResource } from '../lib/api'
import { BADGE_LABEL, PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES, REJECT_REASONS, REVOKE_REASONS, STATUS_LABEL, TODAY } from '../lib/data'

export default function Verifier() {
  const { tr, pick, fmtDate, fmtDateTime } = useLang()
  const { toast } = useStore()
  const queueRes = useResource(() => api('/verifier/queue', { auth: 'staff' }), [])
  const auditRes = useResource(() => api('/verifier/audit', { auth: 'staff' }), [])
  const batchRes = useResource(() => api('/verifier/batches', { auth: 'staff' }), [])
  const regRes = useResource(() => api('/verifier/registrations', { auth: 'staff' }), [])
  const reportRes = useResource(() => api('/verifier/reports', { auth: 'staff' }), [])
  const [viewing, setViewing] = useState(null) // { path, name }
  const [filter, setFilter] = useState('all')
  const [selKey, setSelKey] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState(0)
  const [busy, setBusy] = useState(false)
  const [logTab, setLogTab] = useState('batch') // 'trail' | 'batch'; batch on-chain dibuka lebih dulu
  const [confirm, confirmDialog] = useConfirm()

  const queue = queueRes.data || []
  const audit = auditRes.data || []
  // Filter hanya untuk jenis bukti yang ada di antrean; filter yang jenisnya sudah habis kembali ke "Semua"
  const queuedTypes = PROOF_TYPES.filter((t) => queue.some((q) => q.type === t))
  const activeFilter = filter !== 'all' && !queuedTypes.includes(filter) ? 'all' : filter
  const items = queue.filter((q) => activeFilter === 'all' || q.type === activeFilter)
  const keyOf = (q) => q.pilgrim.id + ':' + q.type
  const sel = items.find((q) => keyOf(q) === selKey) || items[0]
  const ageHours = (q) => Math.max(1, Math.round((Date.now() - new Date(q.proof.uploadedAt)) / 3600000))

  const decide = async (ok) => {
    const details = [
      [tr('Jamaah', 'Pilgrim'), sel.pilgrim.passportName],
      [tr('Bukti', 'Proof'), pick(PROOF_LABEL[sel.type])],
      [tr('Travel', 'Agency'), sel.ppiu.name],
    ]
    const permanent = tr('Keputusan ini dicatat permanen di blockchain dan tidak bisa dibatalkan.', 'This decision is recorded permanently on the blockchain and cannot be undone.')
    const sure = await confirm(ok
      ? {
          title: tr('Tandai bukti terverifikasi?', 'Mark this proof verified?'),
          message: tr('Anda menyatakan bukti ini sudah dicocokkan dan sesuai dengan sumber aslinya.', 'You confirm this proof was checked and matches its original source.'),
          details,
          note: permanent,
          confirmLabel: tr('Ya, verifikasi', 'Yes, verify'),
        }
      : {
          title: tr('Tolak bukti ini?', 'Reject this proof?'),
          message: tr('Bukti dikembalikan ke travel untuk diunggah ulang. Alasannya tampil di halaman jamaah.', 'The proof goes back to the agency to re-upload. The reason is shown on the pilgrim page.'),
          details: [...details, [tr('Alasan', 'Reason'), pick(REJECT_REASONS[reason])]],
          note: permanent,
          confirmLabel: tr('Ya, tolak bukti', 'Yes, reject proof'),
          danger: true,
        })
    if (!sure) return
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
    const sure = await confirm({
      title: approve ? tr('Setujui pendaftaran travel?', 'Approve this agency?') : tr('Tolak pendaftaran travel?', 'Reject this agency?'),
      message: approve
        ? tr('Akun travel langsung aktif dan bisa mulai membuat grup.', 'The agency account becomes active right away and can start creating groups.')
        : tr('Travel tidak bisa masuk dengan akun ini.', 'The agency cannot sign in with this account.'),
      details: [
        [tr('Travel', 'Agency'), reg.name],
        [tr('Nomor izin', 'License'), reg.license],
        [tr('Penanggung jawab', 'Person in charge'), reg.picName],
      ],
      note: approve ? tr('Pastikan nomor izin sudah dicocokkan ke daftar resmi PPIU Kemenhaj.', 'Make sure the license number matches the official ministry PPIU list.') : undefined,
      confirmLabel: approve ? tr('Ya, setujui', 'Yes, approve') : tr('Ya, tolak', 'Yes, reject'),
      danger: !approve,
    })
    if (!sure) return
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

  const handleReport = async (rep, status) => {
    const resolved = status === 'resolved'
    const sure = await confirm({
      title: resolved ? tr('Tandai laporan selesai?', 'Mark report resolved?') : tr('Tutup laporan: data sudah benar?', 'Close report: data is correct?'),
      message: resolved
        ? tr('Masalah yang dilaporkan sudah diperbaiki. Jamaah diberi tahu lewat WhatsApp.', 'The reported problem was fixed. The pilgrim is notified on WhatsApp.')
        : tr('Anda sudah mengecek ke sumbernya dan datanya sesuai. Laporan ditutup tanpa perubahan.', 'You checked the source and the data matches. The report is closed without changes.'),
      details: [
        [tr('Jamaah', 'Pilgrim'), rep.pilgrimName],
        [tr('Laporan', 'Report'), rep.text],
      ],
      confirmLabel: resolved ? tr('Ya, selesai', 'Yes, resolved') : tr('Ya, tutup laporan', 'Yes, close report'),
      danger: !resolved,
    })
    if (!sure) return
    setBusy(true)
    try {
      await api('/verifier/reports/' + rep.id, { method: 'POST', auth: 'staff', body: { status } })
      toast(status === 'resolved'
        ? tr('Laporan ditandai selesai. Jamaah diberi tahu lewat WhatsApp.', 'Report marked resolved. The pilgrim was notified on WhatsApp.')
        : tr('Laporan ditutup: data sesuai sumber.', 'Report closed: data matches the source.'))
      reportRes.reload()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
  }

  const openReports = (reportRes.data || []).filter((r) => r.status === 'open')
  // Jadwal tulis batch otomatis dari server (jam ditampilkan di zona waktu perangkat)
  const auto = batchRes.data?.auto
  const clock = (iso) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

  const anchorNow = async () => {
    const { chain, pending } = batchRes.data
    const onchain = chain.mode === 'onchain'
    const sure = await confirm({
      title: tr('Tulis batch sekarang?', 'Write the batch now?'),
      message: onchain
        ? tr(`${pending} catatan dikumpulkan menjadi satu batch dan ditulis ke ${chain.network}.`, `${pending} records are batched and written to ${chain.network}.`)
        : tr(`${pending} catatan dikumpulkan menjadi satu batch.`, `${pending} records are collected into one batch.`),
      extra: <PendingPreview count={pending} />,
      note: onchain ? tr('Transaksi memakai saldo dompet server dan tidak bisa dibatalkan.', 'The transaction uses the server wallet balance and cannot be undone.') : undefined,
      confirmLabel: tr('Ya, tulis batch', 'Yes, write batch'),
    })
    if (!sure) return
    setBusy(true)
    try {
      const r = await api('/verifier/batches/anchor', { method: 'POST', auth: 'staff' })
      if (r.skipped === 'chain unreachable') toast(tr('Node blockchain tidak terhubung. Catatan tetap menunggu dan akan ditulis begitu node aktif lagi.', 'The blockchain node is not reachable. Records stay pending and will be written once it is back.'))
      else if (!r.batch) toast(tr('Tidak ada catatan baru untuk ditulis', 'No new records to write'))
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
        <div className={openReports.length ? 'kpi--warn' : ''}><span>{tr('Laporan jamaah', 'Pilgrim reports')}</span><b>{openReports.length}</b><small>{tr('belum ditangani', 'not handled yet')}</small></div>
        <div><span>{tr('Catatan menunggu batch', 'Records awaiting batch')}</span><b>{batchRes.data?.pending ?? '—'}</b><small>{batchRes.data?.chain.mode === 'unreachable' ? tr('chain tidak terhubung', 'chain unreachable') : auto?.nextRunAt ? tr(`otomatis pukul ${clock(auto.nextRunAt)}`, `auto at ${clock(auto.nextRunAt)}`) : batchRes.data?.chain.network || tr('mode lokal', 'local mode')}</small></div>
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

      {openReports.length > 0 && (
        <section className="panel">
          <div className="panel__head">
            <h2>{tr('Laporan dari jamaah', 'Reports from pilgrims')} ({openReports.length})</h2>
            <p className="muted small">{tr('Jamaah melihat data yang tidak cocok. Cek ke sumbernya; kalau salah, minta travel mengunggah ulang buktinya.', 'A pilgrim spotted mismatched data. Check the source; if it is wrong, ask the agency to re-upload the proof.')}</p>
          </div>
          <div className="tablewrap">
            <table className="table">
              <thead><tr><th>{tr('Masuk', 'Received')}</th><th>{tr('Jamaah', 'Pilgrim')}</th><th>{tr('Bagian', 'Part')}</th><th>{tr('Laporan', 'Report')}</th><th /></tr></thead>
              <tbody>
                {openReports.map((rep) => (
                  <tr key={rep.id}>
                    <td className="nowrap">{fmtDateTime(rep.createdAt)}</td>
                    <td><b>{rep.pilgrimName}</b><small className="muted block">{rep.ppiuName} · {rep.groupId} · {rep.token}</small></td>
                    <td>{PROOF_LABEL[rep.part] ? pick(PROOF_LABEL[rep.part]) : tr('Lainnya', 'Other')}</td>
                    <td className="reporttext">{rep.text}</td>
                    <td className="rowactions">
                      <PillButton icon="check" disabled={busy} onClick={() => handleReport(rep, 'resolved')}>{tr('Selesai', 'Resolved')}</PillButton>
                      <button className="linkbtn" disabled={busy} onClick={() => handleReport(rep, 'dismissed')}>{tr('Data sudah benar', 'Data is correct')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {queuedTypes.length > 0 && (
        <div className="chips">
          <button className={activeFilter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>{tr('Semua', 'All')} ({queue.length})</button>
          {queuedTypes.map((t) => <button key={t} className={activeFilter === t ? 'is-on' : ''} onClick={() => setFilter(t)}>{pick(PROOF_LABEL[t])} ({queue.filter((q) => q.type === t).length})</button>)}
        </div>
      )}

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
              <table className="matchtable">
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
                {sel.proof.fileName && (
                  <>
                    <dt>File</dt>
                    <dd>
                      <button className="linkbtn" onClick={() => setViewing({ path: `/verifier/proofs/${sel.pilgrim.id}/${sel.type}/file`, name: sel.proof.fileName })}>
                        <Icon name="eye" size={14} /> {sel.proof.fileName}
                      </button>
                    </dd>
                  </>
                )}
                <dt>{tr('Batas bukti', 'Proof due')}</dt><dd>{fmtDate(deadlineOf(sel.group, sel.type))} (H-{sel.group.thresholds[sel.type]}, {daysLeftText(daysBetween(TODAY, deadlineOf(sel.group, sel.type)), tr)})</dd>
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

      {/* Jejak verifikasi dan batch on-chain dalam satu panel berpindah, supaya daftar batch yang panjang tidak menenggelamkan jejak */}
      <section className="panel">
        <div className="segmented logtabs" role="tablist" aria-label={tr('Catatan', 'Records')}>
          <button type="button" role="tab" aria-selected={logTab === 'trail'} className={logTab === 'trail' ? 'is-on' : ''} onClick={() => setLogTab('trail')}>
            <Icon name="check" size={16} />{tr('Jejak verifikasi', 'Verification trail')} <span className="count">{audit.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={logTab === 'batch'} className={logTab === 'batch' ? 'is-on' : ''} onClick={() => setLogTab('batch')}>
            <Icon name="layers" size={16} />{tr('Batch on-chain', 'On-chain batches')} <span className="count">{batchRes.data?.batches.length ?? 0}</span>
          </button>
        </div>
        {logTab === 'trail' ? (
          <>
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
          </>
        ) : (
          <>
            <div className="panel__head">
              <div>
                <p className="muted small">
                  {batchRes.data?.chain.mode === 'onchain'
                    ? tr(`Catatan dikumpulkan menjadi satu Merkle root dan ditulis ke kontrak di ${batchRes.data.chain.network}.`, `Records are batched into one Merkle root and written to the contract on ${batchRes.data.chain.network}.`)
                    : batchRes.data?.chain.mode === 'unreachable'
                    ? tr(`Node blockchain di RPC_URL tidak menjawab (${batchRes.data.chain.error}). Catatan baru menunggu dan ditulis begitu node aktif lagi. Untuk Hardhat lokal, jalankan node dan deploy kontraknya dulu.`, `The blockchain node at RPC_URL is not answering (${batchRes.data.chain.error}). New records wait and are written once it is back. For local Hardhat, start the node and deploy the contract first.`)
                    : tr('Mode lokal: batch dibuat dan bisa dicek, tapi belum dikirim ke blockchain. Isi RPC_URL, ANCHOR_PRIVATE_KEY, dan REGISTRY_ADDRESS di server/.env untuk mengaktifkan.', 'Local mode: batches are built and verifiable but not sent to the blockchain. Set RPC_URL, ANCHOR_PRIVATE_KEY, and REGISTRY_ADDRESS in server/.env to enable it.')}
                </p>
                {auto?.everyMinutes && <AutoAnchorChip auto={auto} onDue={batchRes.reload} />}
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
                          <td>{b.txUrl ? <a className="txlink" href={b.txUrl} target="_blank" rel="noreferrer"><Icon name="link" size={13} />Explorer</a> : b.txHash ? <HashLine hash={b.txHash} /> : <span className="muted">—</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </LoadState>
          </>
        )}
      </section>

      <DangerZone confirm={confirm} onRevoked={() => batchRes.reload()} />

      {viewing && <FileViewer file={viewing} onClose={() => setViewing(null)} />}
      {confirmDialog}
    </div>
  )
}

// Menampilkan file bukti di dalam konsol. Setiap pembukaan dicatat di server.
function FileViewer({ file, onClose }) {
  const { tr } = useLang()
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    let url
    let alive = true
    apiFile(file.path)
      .then((f) => {
        url = f.url
        if (alive) setState({ ...f })
        else URL.revokeObjectURL(f.url)
      })
      .catch((error) => alive && setState({ error }))
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.path])

  return (
    <Modal title={file.name} onClose={onClose} wide>
      {state.loading && <p className="muted">{tr('Memuat file…', 'Loading file…')}</p>}
      {state.error && <p className="formerror" role="alert">{state.error.message}</p>}
      {state.url && (state.type.startsWith('image/')
        ? <img className="fileview" src={state.url} alt={file.name} />
        : <iframe className="fileview fileview--doc" src={state.url} title={file.name} />)}
      {state.url && (
        <p className="muted small">
          <Icon name="lock" size={14} /> {tr('Pembukaan file ini tercatat di log akses.', 'Opening this file is recorded in the access log.')}{' '}
          <a href={state.url} download={file.name}>{tr('Unduh', 'Download')}</a>
        </p>
      )}
    </Modal>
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

// Isi batch berikutnya, dibuka dari dialog konfirmasi: catatan yang akan jadi daun Merkle
// dan perubahan lencana yang ikut dikirim lewat setBadge
function PendingPreview({ count }) {
  const { tr, pick, fmtDateTime } = useLang()
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const toggle = async () => {
    setOpen((o) => !o)
    if (data || open) return
    try {
      setData(await api('/verifier/batches/pending', { auth: 'staff' }))
    } catch (err) {
      setError(err.message)
    }
  }
  const describe = (r) => {
    const p = r.payload
    // ID samaran jamaah dipendekkan; nama asli memang tidak pernah masuk catatan
    const who = p.pilgrim ? `${tr('jamaah', 'pilgrim')} ${String(p.pilgrim).slice(0, 10)}…` : ''
    if (r.kind === 'proof') return [`${pick(PROOF_LABEL[p.proof]) || p.proof} · ${STATUS_LABEL[p.status] ? pick(STATUS_LABEL[p.status]) : p.status}`, `${p.group} · ${who}`]
    if (r.kind === 'deposit') return [`${tr('Setoran', 'Deposit')} · Rp${Number(p.amount).toLocaleString('id-ID')}`, `${p.group} · ${who}`]
    if (r.kind === 'badge') return [`${tr('Lencana', 'Badge')} · ${BADGE_LABEL[p.badge] ? pick(BADGE_LABEL[p.badge]) : p.badge}`, r.ppiuName || p.ppiu]
    return [r.kind, '']
  }
  return (
    <div className="pendingpreview">
      <div className="pendingpreview__head">
        <span><b>{count}</b> {tr('catatan dalam batch ini', 'records in this batch')}</span>
        <button type="button" className="linkbtn" aria-expanded={open} onClick={toggle}>
          {open ? tr('Sembunyikan', 'Hide') : tr('Lihat catatan', 'View records')}
        </button>
      </div>
      {open && (
        error ? <p className="formerror" role="alert">{error}</p>
          : !data ? <p className="muted small">{tr('Memuat…', 'Loading…')}</p>
          : (
            <>
              <ol className="pendinglist">
                {data.records.map((r) => {
                  const [main, sub] = describe(r)
                  return (
                    <li key={r.hash}>
                      <div><b>{main}</b><small>{sub}</small></div>
                      <div className="pendinglist__meta"><small>{fmtDateTime(r.createdAt)}</small><code title={r.hash}>{r.hash.slice(0, 10)}…</code></div>
                    </li>
                  )
                })}
              </ol>
              {data.badges.length > 0 && (
                <p className="muted small">{tr(
                  `Juga dikirim: ${data.badges.length} perubahan lencana lewat setBadge (${data.badges.map((b) => `${b.ppiuName} → ${pick(BADGE_LABEL[b.badge])}`).join(', ')}).`,
                  `Also sent: ${data.badges.length} badge change(s) via setBadge (${data.badges.map((b) => `${b.ppiuName} → ${pick(BADGE_LABEL[b.badge])}`).join(', ')}).`)}</p>
              )}
            </>
          )
      )}
    </div>
  )
}

// Zona berbahaya: pencabutan lencana adalah keputusan manual yang permanen
function DangerZone({ confirm, onRevoked }) {
  const { tr, pick } = useLang()
  const { toast } = useStore()
  const ppiuRes = useResource(() => api('/ppius'), [])
  const [ppiuId, setPpiuId] = useState('')
  const [reason, setReason] = useState('fake_proof')
  const [detail, setDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const options = (ppiuRes.data || []).filter((p) => p.badge !== 'revoked')

  const submit = async (e) => {
    e.preventDefault()
    const ppiu = options.find((p) => p.id === ppiuId)
    if (!ppiu) return
    const sure = await confirm({
      title: tr(`Cabut lencana ${ppiu.name}?`, `Revoke the badge of ${ppiu.name}?`),
      message: tr('Lencana berubah jadi Dicabut di halaman publik dan tidak akan naik lagi lewat aturan otomatis.', 'The badge becomes Revoked on the public page and automatic rules will not lift it again.'),
      details: [
        [tr('Travel', 'Agency'), `${ppiu.name} · ${ppiu.license}`],
        [tr('Lencana sekarang', 'Current badge'), pick(BADGE_LABEL[ppiu.badge])],
        [tr('Alasan', 'Reason'), pick(REVOKE_REASONS[reason]) + (detail.trim() ? `. ${detail.trim()}` : '')],
      ],
      note: tr('Pencabutan dicatat permanen di blockchain pada batch berikutnya dan tidak bisa dihapus.', 'The revocation is written permanently on-chain in the next batch and cannot be deleted.'),
      confirmLabel: tr('Ya, cabut lencana', 'Yes, revoke badge'),
      danger: true,
    })
    if (!sure) return
    setBusy(true)
    try {
      await api(`/verifier/ppius/${ppiu.id}/revoke`, { method: 'POST', auth: 'staff', body: { reason, detail: detail.trim() || undefined } })
      toast(tr(`Lencana ${ppiu.name} dicabut`, `${ppiu.name}'s badge revoked`))
      setPpiuId(''); setDetail('')
      ppiuRes.reload(); onRevoked()
    } catch (err) {
      toast(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel dangerzone" aria-labelledby="danger-title">
      <div className="panel__head">
        <h2 id="danger-title">{tr('Cabut lencana travel', 'Revoke an agency badge')}</h2>
      </div>
      <p className="muted">{tr('Cabut lencana travel bila buktinya terbukti palsu atau grupnya gagal berangkat karena pemesanan tidak ada. Keputusan ini permanen.', 'Revoke an agency badge when its proof is shown to be fake or a group failed to depart because nothing was booked. This is permanent.')}</p>
      <form className="dangerzone__form" onSubmit={submit}>
        <label className="field"><span>{tr('Travel', 'Agency')}</span>
          <select id="revoke-ppiu" required value={ppiuId} onChange={(e) => setPpiuId(e.target.value)}>
            <option value="">{tr('Pilih travel', 'Choose an agency')}</option>
            {options.map((p) => <option key={p.id} value={p.id}>{p.name} · {pick(BADGE_LABEL[p.badge])}</option>)}
          </select>
        </label>
        <label className="field"><span>{tr('Alasan', 'Reason')}</span>
          <select id="revoke-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {Object.entries(REVOKE_REASONS).map(([k, v]) => <option key={k} value={k}>{pick(v)}</option>)}
          </select>
        </label>
        <label className="field dangerzone__detail"><span>{tr('Keterangan (opsional)', 'Details (optional)')}</span>
          <textarea id="revoke-detail" rows="2" maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={tr('Contoh: tiket grup G-2612 tidak ditemukan di sistem maskapai', 'Example: group G-2612 tickets are not in the airline system')} />
        </label>
        <div className="dangerzone__actions">
          <button type="submit" className="btn btn--danger" disabled={busy || !ppiuId}><Icon name="x" size={16} />{busy ? tr('Mencabut…', 'Revoking…') : tr('Cabut lencana', 'Revoke badge')}</button>
        </div>
      </form>
    </section>
  )
}

// Tanda jadwal anchor otomatis; tanda tanya menampilkan sisa waktu ke penulisan berikutnya
// (hover, fokus, atau klik). Bukan hitung mundur berdetak: sisa waktu dihitung saat info dibuka.
function AutoAnchorChip({ auto, onDue }) {
  const { tr } = useLang()
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [now, setNow] = useState(Date.now())
  const show = () => { setNow(Date.now()); setOpen(true) }
  const left = auto.nextRunAt ? Math.max(0, Math.ceil((Date.parse(auto.nextRunAt) - now) / 60_000)) : null
  // Jadwal di layar sudah lewat: ambil jadwal baru dari server
  useEffect(() => { if (open && left === 0) onDue() }, [open, left, onDue])
  useEffect(() => {
    if (!pinned) return
    const close = (e) => { if (!e.target.closest?.('.autochip')) { setPinned(false); setOpen(false) } }
    const esc = (e) => { if (e.key === 'Escape') { setPinned(false); setOpen(false) } }
    document.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc) }
  }, [pinned])
  const every = auto.everyMinutes % 60 === 0
    ? tr(`${auto.everyMinutes / 60} jam`, `${auto.everyMinutes / 60} hour${auto.everyMinutes === 60 ? '' : 's'}`)
    : tr(`${auto.everyMinutes} menit`, `${auto.everyMinutes} minutes`)
  const span = (m) => (m >= 60 ? tr(`${Math.floor(m / 60)} jam ${m % 60} menit`, `${Math.floor(m / 60)} h ${m % 60} min`) : tr(`${m} menit`, `${m} minutes`))
  return (
    <span className="autochip" onMouseEnter={show} onMouseLeave={() => !pinned && setOpen(false)}>
      <span className="autochip__label"><Icon name="clock" size={14} />{tr(`Anchor otomatis setiap ${every}`, `Auto-anchor every ${every}`)}</span>
      <button type="button" className="autochip__help" aria-label={tr('Kapan anchor otomatis berikutnya?', 'When is the next auto-anchor?')} aria-expanded={open} aria-describedby={open ? 'autochip-tip' : undefined}
        onClick={() => { setPinned((p) => !p); if (pinned) setOpen(false); else show() }} onFocus={show} onBlur={() => !pinned && setOpen(false)}>?</button>
      {open && (
        <span id="autochip-tip" role="tooltip" className="autochip__tip">
          {left == null ? tr('Jadwal berikutnya belum tersedia', 'Next run not scheduled yet')
            : left === 0 ? tr('Anchoring otomatis sedang berjalan', 'Auto-anchoring is running now')
            : tr(`Anchoring otomatis ${span(left)} lagi`, `Auto-anchoring in ${span(left)}`)}
          {auto.lastRunAt && <small>{tr('Terakhir', 'Last')} {new Date(auto.lastRunAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}. {tr('Jam tanpa catatan baru tidak membuat transaksi.', 'Hours with no new records send no transaction.')}</small>}
        </span>
      )}
    </span>
  )
}
