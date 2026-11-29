import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import { BadgeChip, Disclaimer, LoadState } from '../components/ui'
import { useLang } from '../lib/i18n'
import { api, useResource } from '../lib/api'
import { BADGE_LABEL, BADGE_RULE } from '../lib/data'

export default function PpiuDirectory() {
  const { tr, pick, fmtDate } = useLang()
  const res = useResource(() => api('/ppius'), [])
  const ppius = res.data || []
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [filter, setFilter] = useState('all')

  const list = ppius.filter((p) => {
    const hit = (p.name + ' ' + p.license + ' ' + p.city).toLowerCase().includes(q.toLowerCase())
    return hit && (filter === 'all' || p.badge === filter)
  })

  return (
    <div className="page">
      <div className="container">
        <header className="pagehead">
          <h1>{tr('Cek lencana', 'Check an')} <b>{tr('travel umrah', 'umrah agency')}</b></h1>
          <p>{tr('Cari travel dengan nama atau nomor izin PPIU. Lencana menunjukkan apakah bukti pemesanan jamaahnya sudah dicek, bukan penilaian kualitas layanan.', "Search by agency name or PPIU license number. The badge shows whether its pilgrims' booking proof has been checked; it does not rate service quality.")}</p>
        </header>

        <div className="toolbar">
          <label className="search">
            <Icon name="search" size={18} />
            <input id="ppiu-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Nama travel, nomor izin, atau kota', 'Agency name, license number, or city')} />
          </label>
          <div className="chips" role="group" aria-label={tr('Saring status', 'Filter status')}>
            <button className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>{tr('Semua', 'All')}</button>
            {Object.keys(BADGE_LABEL).map((b) => (
              <button key={b} className={filter === b ? 'is-on' : ''} onClick={() => setFilter(b)}>{pick(BADGE_LABEL[b])}</button>
            ))}
          </div>
        </div>

        <div className="dirlayout">
          <div className="dirlist">
            <LoadState res={res}>
            {list.length === 0 && (
              <div className="empty">
                <Icon name="search" size={28} />
                <h3>{tr('Travel tidak ditemukan', 'No agency found')}</h3>
                <p>{tr('Travel yang belum ikut Bayyinah tidak muncul di sini. Tanyakan langsung ke travel Anda apakah mereka punya lencana.', 'Agencies that have not joined Bayyinah do not appear here. Ask your agency directly whether they have a badge.')}</p>
              </div>
            )}
            {list.map((p) => (
              <Link key={p.id} to={'/ppiu/' + p.id} className="dirrow">
                <span className="ppiucard__mono">{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                <div className="dirrow__main">
                  <h3>{p.name}</h3>
                  <p>{p.city} · {tr('Izin PPIU', 'PPIU license')} {p.license}{p.since ? <> · {tr('sejak', 'since')} {p.since}</> : null}</p>
                </div>
                <div className="dirrow__meta">
                  <BadgeChip badge={p.badge} />
                  <small>{tr('Dicek', 'Checked')} {fmtDate(p.checkedAt)}</small>
                </div>
                <Icon name="arrow" size={18} className="dirrow__go" />
              </Link>
            ))}
            </LoadState>
          </div>

          <aside className="legend">
            <h3>{tr('Cara membaca lencana', 'How to read a badge')}</h3>
            {Object.keys(BADGE_LABEL).map((b) => (
              <div key={b} className="legend__item">
                <BadgeChip badge={b} />
                <p>{pick(BADGE_RULE[b])}</p>
              </div>
            ))}
            <p className="legend__note">
              <Icon name="qr" size={16} />
              {tr('Lencana asli selalu berupa QR yang mengarah ke halaman ini. Logo tanpa QR bisa saja palsu.', 'A real badge always carries a QR that points to this site. A logo without a QR could be fake.')}
            </p>
          </aside>
        </div>
        <Disclaimer />
      </div>
    </div>
  )
}
