import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BadgeChip, Disclaimer, FakeQR, HashLine, Progress } from '../components/ui'
import { useLang } from '../lib/i18n'
import { useStore, effectiveStatus, daysBetween } from '../lib/store'
import { BADGE_RULE, PROOF_TYPES, TODAY, badgeHistory, fakeHash } from '../lib/data'

export default function PpiuPublic() {
  const { id } = useParams()
  const { tr, pick, fmtDate, fmtDateTime } = useLang()
  const { ppiuById, groupsOf, pilgrimsOf } = useStore()
  const p = ppiuById(id)

  if (!p) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>{tr('Travel tidak ditemukan', 'Agency not found')}</h3>
          <Link to="/ppiu">{tr('Kembali ke daftar travel', 'Back to agency list')}</Link>
        </div>
      </div>
    )
  }

  const active = groupsOf(p.id).filter((g) => !g.completed)
  const history = badgeHistory[p.id] || [{ at: p.checkedAt + 'T09:00', badge: p.badge, note: { id: 'Status lencana dihitung dari aturan', en: 'Badge status computed from rules' } }]

  return (
    <div className="page">
      <div className="container">
        <Link to="/ppiu" className="back"><Icon name="arrowLeft" size={16} />{tr('Semua travel', 'All agencies')}</Link>

        <section className={'badgehero badgehero--' + p.badge}>
          <div className="badgehero__main">
            <span className="ppiucard__mono ppiucard__mono--lg">{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
            <div>
              <h1>{p.name}</h1>
              <p>{p.city} · {tr('Izin PPIU', 'PPIU license')} {p.license} · {tr('berdiri', 'founded')} {p.since}</p>
              <div className="badgehero__status">
                <BadgeChip badge={p.badge} />
                <span>{tr('Dicek pada', 'Checked on')} {fmtDate(p.checkedAt, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              </div>
              <p className="badgehero__rule">{pick(BADGE_RULE[p.badge])}</p>
            </div>
          </div>
          <div className="badgehero__qr">
            <FakeQR seed={p.id} size={112} />
            <small>bayyinah.id/ppiu/{p.id}</small>
          </div>
        </section>

        <div className="stats4">
          <div><b>{p.groupsDone}</b><span>{tr('grup selesai berangkat', 'groups completed')}</span></div>
          <div><b>{active.length}</b><span>{tr('grup aktif', 'active groups')}</span></div>
          <div><b>{p.pilgrimsVerified}</b><span>{tr('jamaah dengan bukti terverifikasi', 'pilgrims with verified proof')}</span></div>
          <div><b>{TODAY.slice(0, 4) - p.since} {tr('thn', 'yrs')}</b><span>{tr('beroperasi', 'in operation')}</span></div>
        </div>

        <div className="twocol">
          <section className="panel">
            <h2>{tr('Grup keberangkatan aktif', 'Active departure groups')}</h2>
            <p className="muted">{tr('Ringkasan tanpa data pribadi jamaah.', 'Summary without any personal pilgrim data.')}</p>
            {active.length === 0 && <p className="muted">{tr('Tidak ada grup aktif yang terdaftar di Bayyinah.', 'No active groups registered on Bayyinah.')}</p>}
            {active.map((g) => {
              const members = pilgrimsOf(g.id)
              const total = members.length * 4
              const ok = members.reduce((n, m) => n + PROOF_TYPES.filter((t) => m.proofs[t].status === 'verified').length, 0)
              const late = members.reduce((n, m) => n + PROOF_TYPES.filter((t) => effectiveStatus(m.proofs[t], g, t) === 'late').length, 0)
              return (
                <div key={g.id} className="grouprow">
                  <div className="grouprow__head">
                    <div>
                      <h3>{pick(g.name)}</h3>
                      <p>{fmtDate(g.depart)} · {g.airline} · {members.length} {tr('jamaah', 'pilgrims')} · H-{daysBetween(TODAY, g.depart)}</p>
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
            <p className="muted">{tr('Tercatat on-chain. Tidak bisa diubah oleh travel maupun Bayyinah.', 'Recorded on-chain. Cannot be changed by the agency or by Bayyinah.')}</p>
            <ol className="timeline">
              {history.map((h) => (
                <li key={h.at} className={'timeline__item timeline__item--' + h.badge}>
                  <span className="timeline__dot" />
                  <div>
                    <div className="timeline__top"><BadgeChip badge={h.badge} /><small>{fmtDateTime(h.at)}</small></div>
                    <p>{pick(h.note)}</p>
                    <HashLine hash={fakeHash(p.id + h.at)} />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <Disclaimer />
      </div>
    </div>
  )
}
