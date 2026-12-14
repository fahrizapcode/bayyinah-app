import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BackButton, BadgeChip, useShowMore, Disclaimer, HashLine, LoadState, Progress, QRCode, badgeUrl } from '../components/ui'
import { useLang } from '../lib/i18n'
import { effectiveStatus, departLabel } from '../lib/store'
import { api, useResource } from '../lib/api'
import { BADGE_LABEL, BADGE_RULE, PROOF_TYPES, TODAY } from '../lib/data'

export default function PpiuPublic() {
  const { id } = useParams()
  const { tr, pick, fmtDate, fmtDateTime } = useLang()
  const res = useResource(() => api('/ppius/' + id), [id])

  if (res.error?.status === 404) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>{tr('Travel tidak ditemukan', 'Agency not found')}</h3>
          <Link to="/ppiu">{tr('Kembali ke daftar travel', 'Back to agency list')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="container">
        <LoadState res={res}>{res.data && <PpiuBody data={res.data} tr={tr} pick={pick} fmtDate={fmtDate} fmtDateTime={fmtDateTime} />}</LoadState>
        <Disclaimer />
      </div>
    </div>
  )
}

function PpiuBody({ data, tr, pick, fmtDate, fmtDateTime }) {
  const { ppiu: p, groups: active, history } = data
  const [historyShown, historyMore] = useShowMore(history, 10)
  return (
    <>
      <section className={'badgehero badgehero--' + p.badge}>
        <div className="badgehero__main">
          <BackButton to="/ppiu" label={tr('Kembali ke semua travel', 'Back to all agencies')} />
          <span className="ppiucard__mono ppiucard__mono--lg">{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
          <div className="badgehero__title">
            <h1>{p.name}</h1>
            <p>{p.city} · {tr('Izin PPIU', 'PPIU license')} {p.license}{p.since ? <> · {tr('berdiri', 'founded')} {p.since}</> : null}</p>
            <div className="badgehero__status">
              <BadgeChip badge={p.badge} />
              {p.checkedAt && <span>{tr('Dicek pada', 'Checked on')} {fmtDate(p.checkedAt, { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
            </div>
            <p className="badgehero__rule">{pick(BADGE_RULE[p.badge])}</p>
            <ChainBadgeCheck id={p.id} badge={p.badge} />
          </div>
        </div>
        <div className="badgehero__qr">
          <QRCode value={badgeUrl(p.id)} size={112} label={tr('QR halaman lencana', 'Badge page QR')} />
          <small>{badgeUrl(p.id).replace(/^https?:\/\//, '')}</small>
        </div>
      </section>

      <div className="stats4">
        <div><b>{p.groupsDone}</b><span>{tr('grup selesai berangkat', 'groups completed')}</span></div>
        <div><b>{active.length}</b><span>{tr('grup aktif', 'active groups')}</span></div>
        <div><b>{p.pilgrimsVerified}</b><span>{tr('jamaah dengan bukti terverifikasi', 'pilgrims with verified proof')}</span></div>
        <div><b>{p.since ? `${TODAY.slice(0, 4) - p.since} ${tr('thn', 'yrs')}` : '—'}</b><span>{tr('beroperasi', 'in operation')}</span></div>
      </div>

      <div className="twocol">
        <section className="panel">
          <h2>{tr('Grup keberangkatan aktif', 'Active departure groups')}</h2>
          <p className="muted">{tr('Ringkasan tanpa data pribadi jamaah.', 'Summary without any personal pilgrim data.')}</p>
          {active.length === 0 && <p className="muted">{tr('Tidak ada grup aktif yang terdaftar di Bayyinah.', 'No active groups registered on Bayyinah.')}</p>}
          {active.map((g) => {
            const total = g.members.length * 4
            const ok = g.members.reduce((n, m) => n + PROOF_TYPES.filter((t) => m.proofs[t].status === 'verified').length, 0)
            const late = g.members.reduce((n, m) => n + PROOF_TYPES.filter((t) => effectiveStatus(m.proofs[t], g, t) === 'late').length, 0)
            return (
              <div key={g.id} className="grouprow">
                <div className="grouprow__head">
                  <div>
                    <h3>{pick(g.name)}</h3>
                    <p>{fmtDate(g.depart)} · {g.airline} · {g.members.length} {tr('jamaah', 'pilgrims')} · {departLabel(g, tr)}</p>
                  </div>
                  {late > 0 && <span className="status status--late"><Icon name="alert" size={14} />{late} {tr('terlambat', 'overdue')}</span>}
                </div>
                <Progress value={ok} total={total} tone={late ? 'amber' : 'green'} />
                <small className="muted">{ok} {tr('dari', 'of')} {total} {tr('bukti terverifikasi', 'proofs verified')}</small>
              </div>
            )
          })}
        </section>

        <section className="panel">
          <h2>{tr('Riwayat lencana', 'Badge history')}</h2>
          <p className="muted">{tr('Tercatat on-chain di Base. Tidak bisa diubah oleh travel maupun Bayyinah.', 'Recorded on-chain on Base. Cannot be changed by the agency or by Bayyinah.')}</p>
          {history.length === 0 && <p className="muted">{tr('Belum ada riwayat.', 'No history yet.')}</p>}
          <ol className="timeline">
            {historyShown.map((h) => (
              <li key={h.hash} className={'timeline__item timeline__item--' + h.badge}>
                <span className="timeline__dot" />
                <div>
                  <div className="timeline__top"><BadgeChip badge={h.badge} /><small>{fmtDateTime(h.at)}</small></div>
                  <p>{pick(h.note)}</p>
                  <HashLine hash={h.hash} />
                  {h.txUrl && <a className="txlink" href={h.txUrl} target="_blank" rel="noreferrer"><Icon name="link" size={13} />{tr('Lihat transaksi', 'View transaction')}</a>}
                </div>
              </li>
            ))}
          </ol>
          {historyMore}
        </section>
      </div>
    </>
  )
}

// Lencana dibaca langsung dari kontrak dan dibandingkan dengan yang tampil di aplikasi
function ChainBadgeCheck({ id, badge }) {
  const { tr, pick } = useLang()
  const res = useResource(() => api(`/ppius/${id}/chain-badge`), [id, badge])
  const d = res.data
  if (res.loading && !d) return <p className="chaincheck chaincheck--wait"><Icon name="clock" size={15} />{tr('Mencocokkan dengan blockchain…', 'Checking against the blockchain…')}</p>
  if (!d || d.state === 'local') return null
  const link = d.contractUrl && <a href={d.contractUrl} target="_blank" rel="noreferrer">{tr('Lihat di BaseScan', 'View on BaseScan')}</a>
  if (d.state === 'match') return <p className="chaincheck chaincheck--ok"><Icon name="check" size={15} stroke={2.6} />{tr(`Sama dengan blockchain ${d.network}`, `Matches the ${d.network} blockchain`)}{link && <> · {link}</>}</p>
  if (d.state === 'pending') return <p className="chaincheck chaincheck--wait"><Icon name="clock" size={15} />{tr('Perubahan terbaru menunggu dicatat ke blockchain (anchor otomatis tiap 1 jam)', 'The latest change is waiting to be written on-chain (auto-anchor every hour)')}{link && <> · {link}</>}</p>
  if (d.state === 'mismatch') return (
    <p className="chaincheck chaincheck--bad" role="alert"><Icon name="alert" size={15} />
      {tr(`Tidak sama dengan blockchain: kontrak mencatat ${d.onchain ? pick(BADGE_LABEL[d.onchain]) : 'belum ada lencana'}`, `Does not match the blockchain: the contract holds ${d.onchain ? pick(BADGE_LABEL[d.onchain]) : 'no badge'}`)}{link && <> · {link}</>}
    </p>
  )
  return <p className="chaincheck chaincheck--wait"><Icon name="alert" size={15} />{tr('Blockchain sedang tidak bisa dihubungi, coba muat ulang nanti', 'The blockchain cannot be reached right now, try again later')}</p>
}
