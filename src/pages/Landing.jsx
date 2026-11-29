import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon, { PROOF_ICON } from '../components/Icon'
import { PillButton, BadgeChip, Disclaimer } from '../components/ui'
import { useLang } from '../lib/i18n'
import { api, useResource } from '../lib/api'
import { PROOF_LABEL, PROOF_SOURCE, PROOF_TYPES } from '../lib/data'

export default function Landing() {
  const { tr, pick } = useLang()
  const ppius = useResource(() => api('/ppius'), []).data || []
  const navigate = useNavigate()
  const [tab, setTab] = useState('status')
  const [code, setCode] = useState('')
  const [q, setQ] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (tab === 'status') navigate('/cek' + (code ? '?kode=' + encodeURIComponent(code.trim()) : ''))
    else navigate('/ppiu' + (q ? '?q=' + encodeURIComponent(q.trim()) : ''))
  }

  const proofCards = {
    ticket: { tone: 'sky', due: 'H-60', note: tr('Dicocokkan ke situs maskapai', 'Matched on the airline website') },
    makkah: { tone: 'sand', due: 'H-45', note: tr('Dipindai dari QR Nusuk Masar', 'Scanned from Nusuk Masar QR') },
    madinah: { tone: 'green', due: 'H-45', note: tr('Dipindai dari QR Nusuk Masar', 'Scanned from Nusuk Masar QR') },
    visa: { tone: 'night', due: 'H-10', note: tr('Batas peringatan Kemenag', 'Ministry warning threshold') },
  }

  const reasons = [
    { icon: 'search', t: tr('Dicek ke sumber asli', 'Checked at the source'), d: tr('Kode booking dicocokkan ke maskapai, kontrak hotel ke QR Nusuk. Bukan sekadar data yang diketik travel.', 'Booking codes are matched with the airline and hotel contracts with the Nusuk QR, not just data typed in by the agency.') },
    { icon: 'users', t: tr('Per jamaah, bukan per travel', 'Per pilgrim, not per agency'), d: tr('Bukan hanya "apakah travel ini resmi?", tapi "apakah tiket dan hotel saya sudah ada?".', 'Not just "is this agency licensed?" but "do my ticket and hotel exist?".') },
    { icon: 'wallet', t: tr('Tidak memegang dana', 'Never holds funds'), d: tr('Uang tetap di rekening penampungan PPIU. Kami hanya mencatat dan memverifikasi.', "Money stays in the agency's escrow account. We only record and verify.") },
    { icon: 'bell', t: tr('Peringatan sebelum terlambat', 'Warnings before it is too late'), d: tr('Jamaah diberi tahu kalau bukti belum ada mendekati keberangkatan, saat masih sempat bertindak.', 'Pilgrims are alerted when proof is missing near departure, while there is still time to act.') },
    { icon: 'lock', t: tr('Riwayat tidak bisa dihapus', 'History cannot be erased'), d: tr('Setiap bukti dan perubahan status dicatat on-chain. Tetap bisa dicek walau perusahaan ini tutup.', 'Every proof and status change is recorded on-chain, and stays checkable even if this company closes.') },
    { icon: 'whatsapp', t: tr('Sampai ke keluarga lewat WhatsApp', 'Reaches family on WhatsApp'), d: tr('Tanpa instal aplikasi. Anak yang membiayai orang tuanya bisa ikut memantau.', 'No app to install. Children paying for their parents can follow along.') },
  ]

  const steps = [
    { t: tr('PPIU mendaftar', 'Agency registers'), d: tr('Nomor izin dicocokkan ke daftar resmi Kemenhaj.', 'License number is matched with the official ministry list.') },
    { t: tr('Grup dibuat', 'Group is created'), d: tr('Tanggal berangkat, maskapai, hotel, dan daftar jamaah.', 'Departure date, airline, hotels, and pilgrim list.') },
    { t: tr('Bukti diunggah', 'Proof is uploaded'), d: tr('Kode booking, kontrak hotel Nusuk, dan nomor visa.', 'Booking code, Nusuk hotel contract, and visa number.') },
    { t: tr('Dicek ke sumber', 'Checked at source'), d: tr('Verifikator mencocokkan dalam 48 jam, lalu dicek ulang sampai H-1.', 'Verifiers match it within 48 hours, then recheck until D-1.') },
    { t: tr('Jamaah melihat', 'Pilgrims see it'), d: tr('Status masuk ke halaman jamaah dan WhatsApp keluarga.', "Status appears on the pilgrim page and the family's WhatsApp.") },
  ]

  const featured = ppius.filter((p) => p.badge === 'verified').slice(0, 3)

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <img className="hero__img" src="/images/hero.webp" alt="" width="1672" height="940" fetchpriority="high" />
        <div className="hero__shade" />
        <div className="container hero__in">
          <div className="trust">
            <span className="trust__faces">
              {['SA', 'AF', 'NH', 'DS'].map((x) => <i key={x}>{x}</i>)}
            </span>
            <span>
              <b><Icon name="shield" size={13} stroke={2.4} /> {tr('Pilot Jawa Barat', 'West Java pilot')}</b>
              <small>{tr('Gratis untuk jamaah dan keluarga', 'Free for pilgrims and family')}</small>
            </span>
          </div>
          <h1>
            {tr('Pastikan setoran umrah Anda', 'Make sure your umrah payment')}{' '}
            <em>{tr('sudah jadi tiket, hotel, dan visa', 'has become a ticket, hotel, and visa')}</em>
          </h1>
          <p className="hero__lead">
            {tr('Bayyinah mengecek bukti pemesanan setiap jamaah langsung ke maskapai dan Nusuk, lalu menunjukkannya kepada Anda.', "Bayyinah checks each pilgrim's booking proof directly with the airline and Nusuk, then shows it to you.")}
          </p>
          <PillButton to="/cek">{tr('Cek status saya', 'Check my status')}</PillButton>

          <form className="finder" onSubmit={submit}>
            <div className="finder__tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'status'} className={tab === 'status' ? 'is-on' : ''} onClick={() => setTab('status')}>
                {tr('Status jamaah', 'Pilgrim status')}
              </button>
              <button type="button" role="tab" aria-selected={tab === 'ppiu'} className={tab === 'ppiu' ? 'is-on' : ''} onClick={() => setTab('ppiu')}>
                {tr('Lencana travel', 'Agency badge')}
              </button>
            </div>
            {tab === 'status' ? (
              <div className="finder__row">
                <label className="field">
                  <span>{tr('Kode dari WhatsApp', 'Code from WhatsApp')}</span>
                  <input id="hero-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder={tr('contoh: BYN-7K2Q', 'e.g. BYN-7K2Q')} />
                </label>
                <label className="field">
                  <span>{tr('Nomor HP terdaftar', 'Registered phone')}</span>
                  <input id="hero-phone" inputMode="tel" placeholder="0812 xxxx xxxx" />
                </label>
                <PillButton type="submit" icon="search">{tr('Cek', 'Check')}</PillButton>
              </div>
            ) : (
              <div className="finder__row">
                <label className="field field--grow">
                  <span>{tr('Nama travel atau nomor izin PPIU', 'Agency name or license number')}</span>
                  <input id="hero-ppiu" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Nama travel atau nomor izin', 'Agency name or license number')} />
                </label>
                <PillButton type="submit" icon="search">{tr('Cari', 'Search')}</PillButton>
              </div>
            )}
          </form>
        </div>
      </section>

      {/* EMPAT BUKTI */}
      <section className="section section--paper" id="empat-bukti">
        <div className="container">
          <div className="sechead sechead--center">
            <h2>{tr('Empat bukti untuk', 'Four proofs for')} <b>{tr('setiap jamaah', 'every pilgrim')}</b></h2>
            <p>{tr('Status hanya naik setelah bukti dicek ke sumber aslinya, dan setiap perubahan tercatat permanen.', 'A status only moves up after the proof is checked at its source, and every change is recorded permanently.')}</p>
          </div>
          <div className="proofgrid">
            {PROOF_TYPES.map((t) => (
              <article key={t} className="proofcard">
                <div className={'proofcard__art art--' + proofCards[t].tone}>
                  <img src={`/images/proof-${t}.webp`} alt="" width="900" height="560" loading="lazy" />
                  <span className="proofcard__icon"><Icon name={PROOF_ICON[t]} size={18} /></span>
                </div>
                <div className="proofcard__body">
                  <h3>{pick(PROOF_LABEL[t])}</h3>
                  <p>{pick(PROOF_SOURCE[t])}</p>
                  <ul className="ticks">
                    <li>{proofCards[t].note}</li>
                    <li>{tr('Dicek ulang sampai H-1', 'Rechecked until D-1')}</li>
                  </ul>
                </div>
                <div className="proofcard__foot">
                  <span><small>{tr('Batas bukti', 'Proof due')}</small><b>{proofCards[t].due}</b></span>
                  <span className="dot-arrow"><Icon name="arrow" size={15} stroke={2.2} /></span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* TENTANG */}
      <section className="section">
        <div className="container split">
          <div className="split__art">
            <img src="/images/about.webp" alt={tr("Ka'bah dilihat dari lantai atas Masjidil Haram", 'The Kaaba seen from the upper floor of Masjid al-Haram')} width="825" height="1024" loading="lazy" />
            <div className="statcard">
              <b>48 {tr('jam', 'hrs')}</b>
              <span>{tr('target waktu cek setiap bukti', 'target time to check each proof')}</span>
            </div>
          </div>
          <div className="split__text">
            <p className="kicker">{tr('Tentang', 'About')} <b>Bayyinah</b></p>
            <h2>{tr('Bukti yang', 'Proof that is')} <b>{tr('dicek', 'checked')}</b>, {tr('bukan sekadar', 'not just')} <b>{tr('dijanjikan', 'promised')}</b></h2>
            <p>
              {tr(
                'Jamaah membayar bertahap selama berbulan-bulan tanpa cara independen untuk mengetahui apakah uangnya sudah dipakai memesan. Bayyinah memakai bukti yang sudah ada, yaitu kode booking, kontrak hotel Nusuk ber-QR, dan nomor visa, lalu mengeceknya ke sumber aslinya.',
                'Pilgrims pay in instalments for months with no independent way to know whether their money has been used to book. Bayyinah uses proof that already exists, namely booking codes, QR-coded Nusuk hotel contracts, and visa numbers, and checks it at the source.'
              )}
            </p>
            <PillButton to="/cek" variant="dark">{tr('Lihat contoh status jamaah', 'See a sample pilgrim status')}</PillButton>
            <div className="split__mini">
              <div><b>{tr('Gratis', 'Free')}</b><span>{tr('untuk jamaah & keluarga', 'for pilgrims & family')}</span></div>
              <div><b>{tr('Tanpa aplikasi', 'No app')}</b><span>{tr('dibuka dari tautan WhatsApp', 'opens from a WhatsApp link')}</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* KENAPA */}
      <section className="section section--dark" id="kenapa">
        <div className="container">
          <div className="sechead sechead--stack">
            <h2>{tr('Kenapa', 'Why')} <b>Bayyinah</b>?</h2>
            <div>
              <p>{tr('Sistem yang ada menilai travel-nya atau menampilkan data yang diinput travel sendiri. Bayyinah menjawab satu pertanyaan jamaah: uang saya sudah jadi apa?', 'Existing systems rate the agency or show data the agency typed in itself. Bayyinah answers one question for pilgrims: what has my money become?')}</p>
              <PillButton to="/ppiu">{tr('Cek lencana travel', 'Check an agency badge')}</PillButton>
            </div>
          </div>
          <div className="reasons">
            {reasons.map((r) => (
              <article key={r.t} className="reason">
                <span className="reason__icon"><Icon name={r.icon} size={20} /></span>
                <h3>{r.t}</h3>
                <p>{r.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CARA KERJA */}
      <section className="section section--paper" id="cara-kerja">
        <div className="container">
          <div className="sechead">
            <h2>{tr('Cara kerja', 'How it')} <b>{tr('verifikasi', 'works')}</b></h2>
            <p>{tr('Bukti yang tidak cocok dikembalikan ke PPIU untuk diperbaiki. Bukti yang sudah lolos tetap dicek ulang berkala, karena pemesanan bisa dibatalkan.', 'Proof that does not match goes back to the agency to fix. Proof that passes is still rechecked regularly, because bookings can be cancelled.')}</p>
          </div>
          <ol className="steps">
            {steps.map((s, i) => (
              <li key={s.t}>
                <span className="steps__n">{i + 1}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* TRAVEL TERVERIFIKASI */}
      <section className="section">
        <div className="container">
          <div className="sechead sechead--split">
            <h2>{tr('Travel dengan', 'Agencies with a')} <b>{tr('lencana terverifikasi', 'verified badge')}</b></h2>
            <div>
              <p>{tr('Lencana dihitung otomatis dari aturan yang sama untuk semua travel. Tidak ada paket berbayar yang menaikkan status lencana.', 'Badges are computed automatically from the same rules for every agency. No paid plan can raise a badge.')}</p>
            </div>
          </div>
          {featured.length === 0 && (
            <p className="muted">{tr('Belum ada travel dengan lencana terverifikasi. Lencana muncul setelah travel menyelesaikan keberangkatan pertamanya dengan bukti lengkap.', 'No agency has a verified badge yet. A badge appears once an agency completes its first departure with complete proof.')}</p>
          )}
          <div className="ppiugrid">
            {featured.map((p) => (
              <Link key={p.id} to={'/ppiu/' + p.id} className="ppiucard">
                <div className="ppiucard__top">
                  <span className="ppiucard__mono">{p.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
                  <BadgeChip badge={p.badge} />
                </div>
                <h3>{p.name}</h3>
                <p>{p.city} · {tr('Izin', 'License')} {p.license}</p>
                <div className="ppiucard__stats">
                  <span><b>{p.groupsDone}</b>{tr('grup berangkat', 'groups departed')}</span>
                  <span><b>{p.pilgrimsVerified}</b>{tr('jamaah terverifikasi', 'pilgrims verified')}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA PPIU */}
      <section className="section section--tight">
        <div className="container">
          <div className="cta">
            <div>
              <h2>{tr('Travel Anda jujur?', 'Is your agency honest?')} <b>{tr('Buktikan.', 'Prove it.')}</b></h2>
              <p>{tr('Pasang lencana terverifikasi di brosur dan media sosial. Rp35.000 per jamaah per keberangkatan, tanpa biaya bulanan selama pilot.', 'Put a verified badge on your brochures and social media. Rp35,000 per pilgrim per departure, no monthly fee during the pilot.')}</p>
            </div>
            <PillButton to="/mitra/daftar">{tr('Daftarkan travel', 'Register your agency')}</PillButton>
          </div>
          <Disclaimer />
        </div>
      </section>
    </>
  )
}
