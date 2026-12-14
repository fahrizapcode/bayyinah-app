import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Icon, { PROOF_ICON, STATUS_ICON } from '../components/Icon'
import { BackButton, BadgeChip, LoadState, Modal, PillButton, Progress, QRCode, StatusPill, badgeUrl, useConfirm } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, effectiveStatus, deadlineOf, daysBetween, departLabel } from '../lib/store'
import { api, useResource } from '../lib/api'
import { PROOF_LABEL, PROOF_TYPES, TODAY } from '../lib/data'

// Angka rupiah dengan titik ribuan untuk kolom isian; nilai yang disimpan tetap angka polos
const withDots = (digits) => (digits ? Number(digits).toLocaleString('id-ID') : '')

// Tanggal hari ini di zona waktu perangkat, untuk batas minimal tanggal berangkat
const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function groupStats(g, members) {
  let verified = 0, checking = 0, late = 0, soon = 0
  // Batas terdekat dari bukti yang masih harus diunggah PPIU (belum masuk atau ditolak)
  let next = null
  members.forEach((m) =>
    PROOF_TYPES.forEach((t) => {
      const s = effectiveStatus(m.proofs[t], g, t)
      if (s === 'verified') verified++
      if (s === 'checking') checking++
      if (s === 'late') late++
      if (s === 'waiting' || s === 'rejected') {
        const due = deadlineOf(g, t)
        if (daysBetween(TODAY, due) <= 14) soon++
        if (!next || due < next.due) next = { type: t, due }
      }
    })
  )
  return { verified, checking, late, soon, next, total: members.length * 4 }
}

/* ---------- Dasbor ---------- */
export function PpiuDashboard() {
  const res = useResource(() => api('/ppiu/overview', { auth: 'staff' }), [])
  return (
    <div className="appage">
      <LoadState res={res}>{res.data && <DashboardBody {...res.data} />}</LoadState>
    </div>
  )
}

function DashboardBody({ ppiu: me, groups: gs }) {
  const { tr, pick, fmtDate } = useLang()
  const active = gs.filter((g) => !g.completed)
  const all = active.map((g) => ({ g, s: groupStats(g, g.members) }))
  const sum = all.reduce((a, x) => ({ verified: a.verified + x.s.verified, checking: a.checking + x.s.checking, late: a.late + x.s.late, soon: a.soon + x.s.soon, total: a.total + x.s.total, people: a.people + x.g.members.length }), { verified: 0, checking: 0, late: 0, soon: 0, total: 0, people: 0 })

  return (
    <>
      <header className="appage__head">
        <div>
          <h1>{tr('Ringkasan', 'Overview')}</h1>
          <p className="muted">{fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <PillButton to="/mitra/grup/baru" icon="plus">{tr('Buat grup', 'New group')}</PillButton>
      </header>

      <section className="badgepanel">
        <div className="badgepanel__info">
          <small>{tr('Status lencana Anda', 'Your badge status')}</small>
          <div className="badgepanel__row"><BadgeChip badge={me.badge} /><span className="muted">{tr('dihitung otomatis', 'computed automatically')} · {fmtDate(me.checkedAt)}</span></div>
          <p>{active.length === 0
            ? tr('Belum ada grup aktif. Buat grup keberangkatan pertama, lalu unggah bukti tiket, hotel, dan visa sebelum batas waktunya.', 'No active groups yet. Create your first departure group, then upload ticket, hotel, and visa proof before their deadlines.')
            : sum.late === 0
            ? tr('Semua grup aktif memenuhi batas waktu bukti. Pertahankan dengan mengunggah visa sebelum H-10.', 'Every active group meets its proof deadlines. Keep it that way by uploading visas before D-10.')
            : tr('Ada bukti yang terlambat. Lencana berubah menjadi "Perlu perhatian" sampai bukti diunggah.', 'Some proof is overdue. The badge shows "Needs attention" until it is uploaded.')}</p>
          <div className="badgepanel__actions">
            <Link to={'/ppiu/' + me.id} className="btn btn--outline"><Icon name="link" size={16} />{tr('Lihat halaman publik', 'View public page')}</Link>
          </div>
        </div>
        <div className="badgepanel__qr">
          <QRCode value={badgeUrl(me.id)} size={96} label={tr('QR halaman lencana', 'Badge page QR')} />
          <small>{tr('Pasang di brosur', 'Put on brochures')}</small>
        </div>
      </section>

      <div className="kpis">
        <div><span>{tr('Jamaah aktif', 'Active pilgrims')}</span><b>{sum.people}</b><small>{active.length} {tr('grup', 'groups')}</small></div>
        <div><span>{tr('Bukti terverifikasi', 'Proofs verified')}</span><b>{sum.total ? Math.round((sum.verified / sum.total) * 100) : 0}%</b><small>{sum.verified} / {sum.total}</small></div>
        <div><span>{tr('Sedang dicek', 'Being checked')}</span><b>{sum.checking}</b><small>{tr('hasil ≤ 48 jam', 'result ≤ 48 hrs')}</small></div>
        <div className={sum.late ? 'kpi--bad' : ''}><span>{tr('Bukti terlambat', 'Overdue proofs')}</span><b>{sum.late}</b>
          <small>{sum.late ? tr('lewat batas waktu', 'past the deadline') : tr('semua sesuai jadwal', 'all on schedule')}</small></div>
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2>{tr('Grup keberangkatan', 'Departure groups')}</h2>
        </div>
        {gs.length === 0 ? (
          <div className="groupsempty">
            <svg className="groupsempty__art" viewBox="0 0 160 112" aria-hidden="true">
              <rect x="22" y="22" width="116" height="80" rx="12" fill="#eef1ef" />
              <rect x="22" y="22" width="116" height="22" rx="12" fill="#dde3df" />
              <rect x="22" y="34" width="116" height="10" fill="#dde3df" />
              <rect x="46" y="12" width="8" height="20" rx="4" fill="#c4ccc7" />
              <rect x="106" y="12" width="8" height="20" rx="4" fill="#c4ccc7" />
              {[0, 1, 2, 3].map((c) => [0, 1].map((r) => <rect key={c + '-' + r} x={38 + c * 22} y={56 + r * 20} width="14" height="10" rx="3" fill="#dde3df" />))}
              <path d="M96 74l26-9a5 5 0 0 1 3 9l-9 4-6 13-5 1 2-11-9 3-3 4-4 1 1-7-4-4 4-1 4 2z" fill="#b5beb8" />
            </svg>
            <h3>{tr('Belum ada grup keberangkatan', 'No departure groups yet')}</h3>
            <p>{tr('Buat grup pertama, lalu unggah bukti tiket, hotel, dan visa jamaah sebelum batas waktunya.', 'Create the first group, then upload ticket, hotel, and visa proof before the deadlines.')}</p>
            <Link to="/mitra/grup/baru" className="btn btn--primary"><Icon name="plus" size={16} />{tr('Buat grup pertama', 'Create the first group')}</Link>
          </div>
        ) : (
        <div className="tablewrap">
          <table className="table table--groups">
            <thead>
              <tr>
                <th>{tr('Grup', 'Group')}</th>
                <th>{tr('Berangkat', 'Departs')}</th>
                <th>{tr('Jamaah', 'Pilgrims')}</th>
                <th>{tr('Kelengkapan bukti', 'Proof completeness')}</th>
                <th>{tr('Perlu tindakan', 'Needs action')}</th>
                <th aria-label="aksi" />
              </tr>
            </thead>
            <tbody>
              {gs.map((g) => {
                const s = groupStats(g, g.members)
                return (
                  <tr key={g.id}>
                    <td><Link to={'/mitra/grup/' + g.id} className="strong">{pick(g.name)}</Link><small className="muted block">{g.id} · {g.airline}<span className="groupproof"> · {s.verified}/{s.total} {tr('bukti', 'proofs')}</span></small></td>
                    <td data-label={tr('Berangkat', 'Departs')}>{fmtDate(g.depart)}<small className="muted block">{departLabel(g, tr)}</small></td>
                    <td data-label={tr('Jamaah', 'Pilgrims')}>{g.members.length}</td>
                    <td className="cellprogress" data-label={tr('Kelengkapan bukti', 'Proof completeness')}><Progress value={s.verified} total={s.total} tone={s.late ? 'amber' : 'green'} /><small className="muted">{s.verified}/{s.total}</small></td>
                    <td>
                      {g.completed ? <span className="muted">—</span> : s.late ? <StatusPill status="late" /> : s.soon ? <span className="status status--waiting">{s.soon} {tr('mendekati batas', 'due soon')}</span> : (
                        <>
                          <span className="status status--verified"><Icon name={STATUS_ICON.verified} size={14} stroke={2.4} />{tr('Aman', 'On track')}</span>
                          <small className="muted block">
                            {s.next
                              ? `${pick(PROOF_LABEL[s.next.type])} · ${fmtDate(s.next.due, { day: 'numeric', month: 'short' })}`
                              : tr('Semua bukti sudah masuk', 'All proof submitted')}
                          </small>
                        </>
                      )}
                    </td>
                    <td><Link to={'/mitra/grup/' + g.id} className="iconbtn" aria-label={tr('Buka grup', 'Open group')}><Icon name="arrow" size={18} /></Link></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        )}
      </section>
    </>
  )
}

/* ---------- Buat grup ---------- */
export function GroupNew() {
  const { tr, fmtDate, fmtMoney } = useLang()
  const { toast } = useStore()
  const navigate = useNavigate()
  const [confirm, confirmDialog] = useConfirm()
  const [members, setMembers] = useState([{ name: '', phone: '' }])
  // Batas H-60 (tiket) dan H-45 (hotel) adalah nilai bawaan aturan, bisa diubah per grup
  const [form, setForm] = useState({ name: '', depart: '', ret: '', airline: '', flight: '', makkah: '', madinah: '', nMakkah: 5, nMadinah: 3, price: '', ticket: 60, hotel: 45 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const people = members.filter((m) => m.name.trim()).length
    const price = +String(form.price).replace(/\D/g, '') || 0
    // Ringkasan tanggal dan batas bukti, supaya salah ketik tanggal ketahuan sebelum tersimpan
    const sure = await confirm({
      title: tr('Simpan grup ini?', 'Save this group?'),
      message: tr('Periksa lagi tanggalnya. Batas waktu bukti dihitung mundur dari tanggal berangkat.', 'Check the dates again. Proof deadlines count back from the departure date.'),
      details: [
        [tr('Grup', 'Group'), form.name],
        [tr('Berangkat', 'Departs'), form.depart ? fmtDate(form.depart) : '—'],
        [tr('Pulang', 'Returns'), form.ret ? fmtDate(form.ret) : '—'],
        [tr('Jamaah', 'Pilgrims'), String(people)],
        [tr('Harga paket', 'Package price'), price ? fmtMoney(price) : '—'],
        [tr('Batas bukti', 'Proof due'), `${tr('Tiket', 'Ticket')} H-${form.ticket} · Hotel H-${form.hotel} · Visa H-10`],
      ],
      confirmLabel: tr('Ya, simpan grup', 'Yes, save group'),
    })
    if (!sure) return
    setBusy(true)
    setError('')
    try {
      const group = await api('/ppiu/groups', {
        method: 'POST', auth: 'staff',
        body: {
          name: form.name, depart: form.depart, return: form.ret, airline: form.airline, flight: form.flight,
          hotelMakkah: form.makkah, hotelMadinah: form.madinah,
          nights: { makkah: +form.nMakkah, madinah: +form.nMadinah },
          price: +String(form.price).replace(/\D/g, '') || 0,
          thresholds: { ticket: +form.ticket, hotel: +form.hotel },
          members: members.filter((m) => m.name.trim()),
        },
      })
      toast(tr('Grup dibuat', 'Group created'))
      navigate('/mitra/grup/' + group.id)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="appage">
      <header className="appage__head">
        <div className="titled">
          <BackButton to="/mitra" label={tr('Kembali ke ringkasan', 'Back to overview')} />
          <h1>{tr('Buat grup keberangkatan', 'Create a departure group')}</h1>
        </div>
      </header>
      <form className="formgrid" onSubmit={submit}>
        <section className="panel">
          <h2>{tr('Perjalanan', 'Trip')}</h2>
          <label className="field"><span>{tr('Nama grup', 'Group name')}</span><input id="g-name" required placeholder={tr('mis. Umrah Reguler Maret', 'e.g. Regular Umrah March')} value={form.name} onChange={set('name')} /></label>
          <div className="row2">
            <label className="field"><span>{tr('Tanggal berangkat', 'Departure date')}</span><input id="g-depart" type="date" required min={localToday()} value={form.depart} onChange={set('depart')} /></label>
            <label className="field"><span>{tr('Tanggal pulang', 'Return date')}</span><input id="g-return" type="date" required min={form.depart || localToday()} value={form.ret} onChange={set('ret')} /></label>
          </div>
          <div className="row2">
            <label className="field"><span>{tr('Maskapai', 'Airline')}</span><input id="g-airline" required placeholder="Saudia" value={form.airline} onChange={set('airline')} /></label>
            <label className="field"><span>{tr('Penerbangan', 'Flight')}</span><input id="g-flight" placeholder="SV 817 CGK–JED" value={form.flight} onChange={set('flight')} /></label>
          </div>
          <div className="row2">
            <label className="field"><span>{tr('Hotel Makkah', 'Makkah hotel')}</span><input id="g-makkah" required placeholder={tr('Nama hotel di Makkah', 'Hotel name in Makkah')} value={form.makkah} onChange={set('makkah')} /></label>
            <label className="field"><span>{tr('Hotel Madinah', 'Madinah hotel')}</span><input id="g-madinah" required placeholder={tr('Nama hotel di Madinah', 'Hotel name in Madinah')} value={form.madinah} onChange={set('madinah')} /></label>
          </div>
          <div className="row3">
            <label className="field"><span>{tr('Malam di Makkah', 'Nights in Makkah')}</span><input id="g-n-makkah" type="number" min="1" max="30" required value={form.nMakkah} onChange={set('nMakkah')} /></label>
            <label className="field"><span>{tr('Malam di Madinah', 'Nights in Madinah')}</span><input id="g-n-madinah" type="number" min="1" max="30" required value={form.nMadinah} onChange={set('nMadinah')} /></label>
            <label className="field"><span>{tr('Harga paket per jamaah (Rp)', 'Package price per pilgrim (IDR)')}</span><input id="g-price" inputMode="numeric" required placeholder="32.900.000" value={withDots(form.price)} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, '') })} /></label>
          </div>
          <p className="muted small">{tr('Harga paket dipakai untuk menampilkan setoran jamaah dibanding total yang harus dibayar.', "The package price is used to show each pilgrim's deposits against the total due.")}</p>
        </section>

        <section className="panel">
          <h2>{tr('Batas waktu bukti', 'Proof deadlines')}</h2>
          <p className="muted small">{tr('Hari sebelum keberangkatan. Lencana turun kalau bukti belum ada saat batas lewat.', 'Days before departure. The badge drops if proof is missing when a deadline passes.')}</p>
          <div className="row3">
            <label className="field"><span>{tr('Tiket', 'Ticket')} (H-)</span><input id="g-th-ticket" type="number" min="10" max="180" value={form.ticket} onChange={set('ticket')} /></label>
            <label className="field"><span>{tr('Hotel', 'Hotels')} (H-)</span><input id="g-th-hotel" type="number" min="10" max="180" value={form.hotel} onChange={set('hotel')} /></label>
            <label className="field"><span>Visa (H-)</span><input id="g-th-visa" value="10" disabled /></label>
          </div>
          <p className="muted small"><Icon name="alert" size={14} /> {tr('Batas visa mengikuti peringatan Kemenhaj H-10 dan tidak bisa diubah.', 'The visa deadline follows the ministry D-10 warning and cannot be changed.')}</p>

          <h2 className="mt">{tr('Daftar jamaah', 'Pilgrim list')}</h2>
          <p className="muted small">{tr('Nama sesuai paspor. Setiap jamaah menerima tautan status lewat WhatsApp.', 'Names as in passport. Each pilgrim gets a status link on WhatsApp.')}</p>
          <div className="memberlist">
            {members.map((m, i) => (
              <div key={i} className="memberrow">
                <input id={'m-name-' + i} aria-label={tr('Nama', 'Name')} placeholder={tr('Nama sesuai paspor', 'Name as in passport')} value={m.name} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input id={'m-phone-' + i} aria-label="WhatsApp" placeholder="08xx" inputMode="tel" value={m.phone} onChange={(e) => setMembers(members.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />
                <button type="button" className="iconbtn" aria-label={tr('Hapus', 'Remove')} onClick={() => setMembers(members.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
              </div>
            ))}
          </div>
          <div className="btnrow">
            <button type="button" className="btn btn--outline" onClick={() => setMembers([...members, { name: '', phone: '' }])}><Icon name="plus" size={16} />{tr('Tambah jamaah', 'Add pilgrim')}</button>
            <button type="button" className="btn btn--ghost" onClick={() => toast(tr('Impor Excel belum tersedia di versi ini', 'Excel import is not available in this version yet'))}><Icon name="upload" size={16} />{tr('Impor Excel', 'Import Excel')}</button>
          </div>
        </section>

        <div className="formgrid__submit">
          {error && <p className="formerror" role="alert">{error}</p>}
          <PillButton type="submit" disabled={busy}>{tr('Simpan grup', 'Save group')}</PillButton>
        </div>
      </form>
      {confirmDialog}
    </div>
  )
}

/* ---------- Detail grup ---------- */
export function GroupDetail() {
  const { id } = useParams()
  const { tr, pick, fmtDate, fmtMoney } = useLang()
  const { toast } = useStore()
  const res = useResource(() => api('/ppiu/groups/' + id, { auth: 'staff' }), [id])
  const [upload, setUpload] = useState(null) // { pilgrimIds, type }
  const [share, setShare] = useState(null)
  const [deposit, setDeposit] = useState(null)

  if (res.error?.status === 404) return <div className="appage"><p>{tr('Grup tidak ditemukan.', 'Group not found.')}</p><Link to="/mitra">{tr('Kembali', 'Back')}</Link></div>
  if (!res.data) return <div className="appage"><LoadState res={res} /></div>

  const { group: g, members } = res.data
  const s = groupStats(g, members)

  return (
    <div className="appage">
      <header className="appage__head">
        <div className="titled">
          <BackButton to="/mitra" label={tr('Kembali ke ringkasan', 'Back to overview')} />
          <h1>{pick(g.name)}</h1>
          <p className="muted">{g.id} · {fmtDate(g.depart)} – {fmtDate(g.return)} · {g.airline} {g.flight}</p>
        </div>
        {!g.completed && <PillButton onClick={() => setUpload({ pilgrimIds: members.map((m) => m.id), type: 'ticket' })} icon="upload">{tr('Unggah bukti grup', 'Upload group proof')}</PillButton>}
      </header>

      <div className="deadlines">
        {PROOF_TYPES.map((t) => {
          const dl = deadlineOf(g, t)
          const d = daysBetween(TODAY, dl)
          const done = members.filter((m) => m.proofs[t].status === 'verified').length
          return (
            <div key={t} className={'deadline' + (members.length > 0 && done === members.length ? ' deadline--done' : d < 0 && !g.completed ? ' deadline--past' : '')}>
              <Icon name={PROOF_ICON[t]} size={20} />
              <div>
                <b>{pick(PROOF_LABEL[t])}</b>
                <small>H-{g.thresholds[t]} · {fmtDate(dl)}</small>
                <small>{done}/{members.length} {tr('terverifikasi', 'verified')}{d < 0 && done < members.length && !g.completed ? ` · ${tr('lewat batas waktu', 'past the deadline')}` : ''}</small>
              </div>
              {!g.completed && <button className="iconbtn" disabled={done === members.length} aria-label={tr('Unggah', 'Upload')} title={done === members.length ? tr('Semua sudah terverifikasi', 'All verified') : undefined} onClick={() => setUpload({ pilgrimIds: members.map((m) => m.id), type: t })}><Icon name="upload" size={16} /></button>}
            </div>
          )
        })}
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2>{tr('Jamaah', 'Pilgrims')} <span className="muted">({members.length})</span></h2>
          <span className="muted small">{s.verified}/{s.total} {tr('bukti terverifikasi', 'proofs verified')}</span>
        </div>
        {members.length === 0 && <p className="muted">{tr('Belum ada jamaah di grup ini.', 'No pilgrims in this group yet.')}</p>}
        <div className="tablewrap">
          <table className="table table--proofs">
            <thead>
              <tr>
                <th>{tr('Nama sesuai paspor', 'Name as in passport')}</th>
                {PROOF_TYPES.map((t) => <th key={t}>{pick(PROOF_LABEL[t])}</th>)}
                <th>{tr('Setoran', 'Deposits')}</th>
                <th aria-label="aksi" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td><b>{m.passportName}</b><small className="muted block">{m.token}</small></td>
                  {PROOF_TYPES.map((t) => {
                    const st = effectiveStatus(m.proofs[t], g, t)
                    return (
                      <td key={t}>
                        <button className="cellbtn" disabled={g.completed || st === 'verified'} onClick={() => setUpload({ pilgrimIds: [m.id], type: t })} title={st === 'verified' ? tr('Sudah terverifikasi, tidak bisa diganti', 'Verified, can no longer be replaced') : tr('Unggah atau perbarui', 'Upload or update')}>
                          <StatusPill status={st} />
                        </button>
                      </td>
                    )
                  })}
                  <td className="nowrap">
                    <button className="cellbtn" disabled={g.completed} onClick={() => setDeposit(m)} title={tr('Catat setoran', 'Record a deposit')}>
                      <b>{fmtMoney(m.paid)}</b>
                      {g.price > 0 && <small className="muted block">{Math.round((m.paid / g.price) * 100)}% {tr('dari', 'of')} {fmtMoney(g.price)}</small>}
                    </button>
                  </td>
                  <td className="nowrap">
                    <button className="iconbtn" onClick={() => setShare(m)} aria-label={tr('Kirim tautan WhatsApp', 'Send WhatsApp link')}><Icon name="whatsapp" size={18} /></button>
                    <Link className="iconbtn" to={'/mitra/jamaah/' + m.id} aria-label={tr('Lihat sebagai jamaah', 'View as pilgrim')}><Icon name="arrow" size={18} /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {upload && (
        <UploadModal group={g} members={members} init={upload} onClose={() => setUpload(null)}
          onDone={(n) => {
            toast(tr(`${n} bukti masuk antrean verifikasi`, `${n} proof(s) added to the verification queue`))
            setUpload(null)
            res.reload()
          }} />
      )}

      {deposit && (
        <DepositModal group={g} pilgrim={deposit} onClose={() => setDeposit(null)}
          onDone={(out) => {
            toast(tr(`Setoran dicatat. Total ${fmtMoney(out.paid)}`, `Deposit recorded. Total ${fmtMoney(out.paid)}`))
            setDeposit(null)
            res.reload()
          }} />
      )}

      {share && (
        <Modal title={tr('Kirim tautan status', 'Send status link')} onClose={() => setShare(null)}>
          <div className="wapreview">
            <small>{tr('Ke', 'To')} {share.phone}</small>
            <p>{tr(
              `Assalamu'alaikum ${share.name}. Status tiket, hotel, dan visa umrah Anda bisa dicek di bayyinah.id/s/${share.token}. Kode masuk dikirim terpisah.`,
              `Assalamu'alaikum ${share.name}. You can check your umrah ticket, hotel, and visa status at bayyinah.id/s/${share.token}. A sign-in code is sent separately.`
            )}</p>
          </div>
          <PillButton className="pill--block" icon="whatsapp" onClick={async () => {
            try {
              await api(`/ppiu/pilgrims/${share.id}/send-link`, { method: 'POST', auth: 'staff' })
              toast(tr('Tautan terkirim lewat WhatsApp', 'Link sent on WhatsApp'))
            } catch (err) {
              toast(err.message)
            }
            setShare(null)
          }}>{tr('Kirim lewat WhatsApp', 'Send on WhatsApp')}</PillButton>
        </Modal>
      )}
    </div>
  )
}

function UploadModal({ group, members, init, onClose, onDone }) {
  const { tr, pick } = useLang()
  const [type, setType] = useState(init.type)
  const [ids, setIds] = useState(init.pilgrimIds)
  const [code, setCode] = useState(group.pnr || '')
  const [file, setFile] = useState(null)
  const [visa, setVisa] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const hotel = type === 'makkah' || type === 'madinah'
  // Jamaah yang bukti jenis ini sudah terverifikasi tidak bisa dipilih (server juga menolaknya)
  const lockedIds = new Set(members.filter((m) => m.proofs[type].status === 'verified').map((m) => m.id))
  const chosen = ids.filter((id) => !lockedIds.has(id))

  const ref = () => {
    if (type === 'ticket') return `${code} · ${group.flight}`
    if (type === 'visa') return visa
    const name = type === 'makkah' ? group.hotelMakkah : group.hotelMadinah
    const n = group.nights[type]
    return { id: `${name} · ${n} malam`, en: `${name} · ${n} nights` }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (hotel && !file) return setError(tr('Lampirkan kontrak hotel dari Nusuk Masar.', 'Attach the hotel contract from Nusuk Masar.'))
    const names = members.filter((m) => chosen.includes(m.id)).map((m) => m.passportName)
    const r0 = ref()
    const sure = await confirm({
      title: tr('Kirim bukti untuk dicek?', 'Send proof for checking?'),
      message: tr('Bukti masuk antrean verifikator dan statusnya tampil di halaman jamaah.', 'The proof joins the verifier queue and its status shows on the pilgrim page.'),
      details: [
        [tr('Jenis', 'Type'), pick(PROOF_LABEL[type])],
        [tr('Data', 'Details'), typeof r0 === 'string' ? r0 : pick(r0)],
        ...(file ? [['File', file.name]] : []),
        [tr('Jamaah', 'Pilgrims'), `${names.length}: ${names.join(', ')}`],
      ],
      note: tr('Sidik digital bukti dicatat permanen di blockchain. Kalau salah, unggah ulang sebelum diverifikasi; catatan lama tetap ada. Setelah terverifikasi, bukti tidak bisa diganti lagi.', 'The proof fingerprint is recorded permanently on the blockchain. If it is wrong, upload again before it is verified; the old record stays. Once verified, it can no longer be replaced.'),
      confirmLabel: tr('Ya, kirim', 'Yes, send'),
    })
    if (!sure) return
    setBusy(true)
    setError('')
    const form = new FormData()
    form.append('type', type)
    form.append('pilgrimIds', JSON.stringify(chosen))
    const r = ref()
    form.append('ref', typeof r === 'string' ? r : JSON.stringify(r))
    if (file) form.append('file', file)
    try {
      const out = await api(`/ppiu/groups/${group.id}/proofs`, { method: 'POST', auth: 'staff', form })
      onDone(out.updated)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={tr('Unggah bukti', 'Upload proof')} onClose={onClose} wide>
      <form className="stack" onSubmit={submit}>
        <div className="segmented" role="radiogroup" aria-label={tr('Jenis bukti', 'Proof type')}>
          {PROOF_TYPES.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} className={type === t ? 'is-on' : ''} onClick={() => { setType(t); setError('') }}>
              <Icon name={PROOF_ICON[t]} size={16} />{pick(PROOF_LABEL[t])}
            </button>
          ))}
        </div>

        {type === 'ticket' && (
          <div className="row2">
            <label className="field"><span>{tr('Kode booking (PNR)', 'Booking code (PNR)')}</span><input id="up-pnr" required minLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="K7Q2MX" /></label>
            <label className="field"><span>{tr('Penerbangan', 'Flight')}</span><input id="up-flight" value={group.flight} disabled /></label>
          </div>
        )}
        {hotel && (
          <label className="drop">
            <input id="up-file" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => { setFile(e.target.files[0] || null); setError('') }} />
            <Icon name="qr" size={28} />
            <b>{file ? file.name : tr('Pilih kontrak hotel dari Nusuk Masar', 'Choose the hotel contract from Nusuk Masar')}</b>
            <small>{tr('PDF atau foto dengan QR terlihat jelas, maksimal 10 MB. Verifikator memindai QR-nya dan mencocokkan nama hotel, tanggal, dan jumlah kamar.', 'PDF or photo with a clearly visible QR, up to 10 MB. A verifier scans it and matches hotel name, dates, and room count.')}</small>
          </label>
        )}
        {type === 'visa' && (
          <label className="field"><span>{tr('Nomor visa', 'Visa number')}</span><input id="up-visa" required minLength={5} value={visa} onChange={(e) => setVisa(e.target.value)} placeholder="6xxxxxxxxx" /></label>
        )}

        <fieldset className="pickpeople">
          <legend>{tr('Berlaku untuk jamaah', 'Applies to pilgrims')} ({chosen.length})</legend>
          <div className="pickpeople__list">
            {members.map((m) => (
              <label key={m.id} className={'check' + (lockedIds.has(m.id) ? ' is-locked' : '')}>
                <input id={'pick-' + m.id} type="checkbox" disabled={lockedIds.has(m.id)} checked={chosen.includes(m.id)} onChange={(e) => setIds(e.target.checked ? [...ids, m.id] : ids.filter((x) => x !== m.id))} />
                <span>{m.passportName}{lockedIds.has(m.id) && <small className="muted block">{tr('Sudah terverifikasi', 'Already verified')}</small>}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <p className="muted small"><Icon name="lock" size={14} /> {tr('File disimpan di server. Hanya sidik digitalnya (SHA-256) yang ikut dicatat on-chain.', 'Files are stored on the server. Only their fingerprint (SHA-256) is recorded on-chain.')}</p>
        {error && <p className="formerror" role="alert">{error}</p>}
        <PillButton type="submit" icon="upload" disabled={chosen.length === 0 || busy}>{busy ? tr('Mengunggah…', 'Uploading…') : tr('Kirim untuk dicek', 'Send for checking')}</PillButton>
      </form>
      {confirmDialog}
    </Modal>
  )
}

function DepositModal({ group, pilgrim, onClose, onDone }) {
  const { tr, fmtMoney, fmtDate } = useLang()
  const [amount, setAmount] = useState('')
  const [paidOn, setPaidOn] = useState(TODAY)
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const left = group.price > 0 ? group.price - pilgrim.paid : null
  const [confirm, confirmDialog] = useConfirm()

  const submit = async (e) => {
    e.preventDefault()
    if (!file) return setError(tr('Lampirkan bukti transfer ke rekening penampungan.', 'Attach the transfer receipt into the escrow account.'))
    const sure = await confirm({
      title: tr('Simpan setoran ini?', 'Save this deposit?'),
      message: tr('Jamaah dan keluarganya langsung mendapat pesan WhatsApp tentang setoran ini.', 'The pilgrim and family get a WhatsApp message about this deposit right away.'),
      details: [
        [tr('Jamaah', 'Pilgrim'), pilgrim.passportName],
        [tr('Jumlah', 'Amount'), fmtMoney(+amount)],
        [tr('Tanggal setor', 'Deposit date'), fmtDate(paidOn)],
        ['File', file.name],
      ],
      note: tr('Setoran dicatat permanen di blockchain dan tidak bisa dihapus. Pastikan jumlahnya benar.', 'The deposit is recorded permanently on the blockchain and cannot be deleted. Make sure the amount is right.'),
      confirmLabel: tr('Ya, simpan setoran', 'Yes, save deposit'),
    })
    if (!sure) return
    setBusy(true)
    setError('')
    const form = new FormData()
    form.append('amount', amount)
    form.append('paidOn', paidOn)
    form.append('file', file)
    try {
      onDone(await api(`/ppiu/pilgrims/${pilgrim.id}/deposits`, { method: 'POST', auth: 'staff', form }))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={tr('Catat setoran', 'Record a deposit')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted">
          <b>{pilgrim.passportName}</b> · {tr('sudah tercatat', 'recorded so far')} {fmtMoney(pilgrim.paid)}
          {left !== null && <> {tr('dari', 'of')} {fmtMoney(group.price)} ({tr('sisa', 'remaining')} {fmtMoney(left)})</>}
        </p>
        {pilgrim.deposits?.length > 0 && (
          <ul className="depositlist">
            {pilgrim.deposits.map((d) => <li key={d.id}><span>{fmtDate(d.paidOn)}</span><b>{fmtMoney(d.amount)}</b></li>)}
          </ul>
        )}
        <div className="row2">
          <label className="field"><span>{tr('Jumlah (Rp)', 'Amount (IDR)')}</span><input id="dep-amount" inputMode="numeric" required value={withDots(amount)} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} placeholder="5.000.000" /></label>
          <label className="field"><span>{tr('Tanggal setor', 'Deposit date')}</span><input id="dep-date" type="date" required max={TODAY} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} /></label>
        </div>
        <label className="drop">
          <input id="dep-file" type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => { setFile(e.target.files[0] || null); setError('') }} />
          <Icon name="upload" size={28} />
          <b>{file ? file.name : tr('Pilih bukti transfer atau kuitansi', 'Choose the transfer receipt')}</b>
          <small>{tr('Ke rekening penampungan PPIU di Bank Penerima Setoran. PDF atau foto, maksimal 10 MB.', "Into the agency's escrow account at the receiving bank. PDF or photo, up to 10 MB.")}</small>
        </label>
        <p className="muted small"><Icon name="lock" size={14} /> {tr('Bayyinah tidak menerima uang. Jamaah dan keluarganya mendapat pesan WhatsApp, dan sidik digital bukti ikut dicatat on-chain.', 'Bayyinah never receives money. The pilgrim and family get a WhatsApp message, and the receipt fingerprint is recorded on-chain.')}</p>
        {error && <p className="formerror" role="alert">{error}</p>}
        <PillButton type="submit" icon="check" disabled={busy || !amount}>{busy ? tr('Menyimpan…', 'Saving…') : tr('Simpan setoran', 'Save deposit')}</PillButton>
      </form>
      {confirmDialog}
    </Modal>
  )
}
