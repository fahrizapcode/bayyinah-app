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
  const [q, setQ] = useState('')

  const submit = (e) => {
    e.preventDefault()
    navigate('/ppiu' + (q ? '?q=' + encodeURIComponent(q.trim()) : ''))
  }

  const proofCards = {
    ticket: { tone: 'sky', due: 'H-60', note: tr('Dicocokkan ke situs maskapai', 'Matched on the airline website') },
    makkah: { tone: 'sand', due: 'H-45', note: tr('Dipindai dari QR Nusuk Masar', 'Scanned from Nusuk Masar QR') },
    madinah: { tone: 'green', due: 'H-45', note: tr('Dipindai dari QR Nusuk Masar', 'Scanned from Nusuk Masar QR') },
    visa: { tone: 'night', due: 'H-10', note: tr('Batas peringatan Kemenag', 'Ministry warning threshold') },
  }

  // Perbandingan per masalah: keadaan sekarang vs dengan Bayyinah
  const reasons = [
    { icon: 'search', t: tr('Sumber bukti', 'Source of proof'),
      without: tr('Percaya data yang diketik travel sendiri.', 'Trusting data the agency typed in itself.'),
      with: tr('Kode booking dicocokkan ke maskapai, kontrak hotel ke QR Nusuk.', 'Booking codes matched with the airline, hotel contracts with the Nusuk QR.') },
    { icon: 'users', t: tr('Yang dicek', 'What is checked'),
      without: tr('Hanya tahu travel-nya berizin resmi.', 'Only knowing the agency is licensed.'),
      with: tr('Tiket, hotel, dan visa atas nama Anda sendiri.', 'The ticket, hotels, and visa in your own name.') },
    { icon: 'wallet', t: tr('Setoran', 'Payments'),
      without: tr('Membayar berbulan-bulan tanpa tahu uangnya sudah jadi apa.', 'Paying for months without knowing what the money became.'),
      with: tr('Setiap setoran tercatat. Uang tetap di rekening penampungan PPIU, kami tidak memegangnya.', "Every payment is recorded. Money stays in the agency's escrow account; we never hold it.") },
    { icon: 'bell', t: tr('Waktu tahu masalah', 'When problems surface'),
      without: tr('Ketahuan beberapa hari sebelum berangkat.', 'Found out days before departure.'),
      with: tr('Diperingatkan sejak batas bukti H-60, saat masih sempat bertindak.', 'Warned from the D-60 proof deadline, while there is still time to act.') },
    { icon: 'lock', t: tr('Riwayat', 'History'),
      without: tr('Catatan bisa diubah, atau hilang bersama travel-nya.', 'Records can be edited, or vanish with the agency.'),
      with: tr('Dicatat on-chain dan tetap bisa dicek walau perusahaan ini tutup.', 'Recorded on-chain, still checkable even if this company closes.') },
    { icon: 'whatsapp', t: tr('Keluarga', 'Family'),
      without: tr('Hanya bisa bertanya ke travel dan menunggu jawaban.', 'Can only ask the agency and wait for a reply.'),
      with: tr('Ikut memantau lewat tautan WhatsApp, tanpa instal aplikasi.', 'Follows along through a WhatsApp link, no app to install.') },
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
      <section className="hero hero--split">
        {/* Ilustrasi jemaah di kanan; tiga kartu bukti melayang di atasnya */}
        <div className="hero__art">
          <img className="hero__img" src="/images/hero-pilgrims.webp" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/images/hero.webp' }} alt="" width="1800" height="1012" fetchpriority="high" />
          <div className="hero__fade" />
          <div className="orbit" aria-hidden="true">
            <svg className="orbit__arc" viewBox="0 0 400 140" preserveAspectRatio="none"><path d="M10 130 Q200 -40 390 130" /></svg>
            {[['ticket', tr('Tiket', 'Ticket')], ['makkah', 'Hotel'], ['visa', 'Visa']].map(([t, label], i) => (
              <span key={t} className={'orbit__card orbit__card--' + i}>
                <Icon name={PROOF_ICON[t]} size={26} stroke={1.8} />
                <small>{label}</small>
                <i><Icon name="check" size={12} stroke={3} /></i>
              </span>
            ))}
          </div>
        </div>
        <div className="container hero__in">
          <span className="hero__pill"><Icon name="check" size={13} stroke={2.6} /> {tr('Pilot Jawa Barat · Gratis untuk jamaah', 'West Java pilot · Free for pilgrims')}</span>
          <h1>
            {tr('Pastikan setoran umrah Anda', 'Make sure your umrah payment')}{' '}
            <em>{tr('sudah jadi tiket, hotel, dan visa', 'has become a ticket, hotel, and visa')}</em>
          </h1>
          <p className="hero__lead">
            {tr('Bayyinah mengecek bukti pemesanan setiap jamaah langsung ke maskapai dan Nusuk, lalu menunjukkannya kepada Anda.', "Bayyinah checks each pilgrim's booking proof directly with the airline and Nusuk, then shows it to you.")}
          </p>
        </div>
        <div className="container hero__bottom">
          <div className="herocard">
            <PillButton to="/cek" variant="dark">{tr('Cek status saya', 'Check my status')}</PillButton>
            <form className="finder" onSubmit={submit} role="search">
              <p className="finder__title"><Icon name="shield" size={16} /> {tr('Cek lencana travel', 'Check an agency badge')}</p>
              <div className="finder__row">
                <label className="field field--grow">
                  <span className="sr-only">{tr('Nama travel atau nomor izin PPIU', 'Agency name or license number')}</span>
                  <input id="hero-ppiu" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Nama travel atau nomor izin PPIU', 'Agency name or license number')} />
                </label>
                <PillButton type="submit" icon="search">{tr('Cari', 'Search')}</PillButton>
              </div>
            </form>
            <ul className="herocard__chips">
              {PROOF_TYPES.map((t) => <li key={t}>{pick(PROOF_LABEL[t])}</li>)}
            </ul>
          </div>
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
                  <small>{tr('Batas bukti', 'Proof due')}</small>
                  <b>{proofCards[t].due}</b>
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
            <div className="sechead__aside">
              <p>{tr('Sistem yang ada menilai travel-nya atau menampilkan data yang diinput travel sendiri. Bayyinah menjawab satu pertanyaan jamaah: uang saya sudah jadi apa?', 'Existing systems rate the agency or show data the agency typed in itself. Bayyinah answers one question for pilgrims: what has my money become?')}</p>
              <PillButton to="/ppiu" className="only-wide">{tr('Cek lencana travel', 'Check an agency badge')}</PillButton>
            </div>
          </div>
          <div className="compare">
            <div className="compare__head" aria-hidden="true">
              <span />
              <span>{tr('Tanpa Bayyinah', 'Without Bayyinah')}</span>
              <span>{tr('Dengan Bayyinah', 'With Bayyinah')}</span>
            </div>
            {reasons.map((r) => (
              <div key={r.t} className="compare__row">
                <h3><Icon name={r.icon} size={18} /> {r.t}</h3>
                <p className="compare__without"><Icon name="x" size={15} stroke={2.4} /><span><b>{tr('Tanpa Bayyinah', 'Without Bayyinah')}: </b>{r.without}</span></p>
                <p className="compare__with"><Icon name="check" size={15} stroke={2.6} /><span><b>{tr('Dengan Bayyinah', 'With Bayyinah')}: </b>{r.with}</span></p>
              </div>
            ))}
          </div>
          {/* Di HP tombolnya di bawah tabel */}
          <div className="only-narrow compare__cta">
            <PillButton to="/ppiu">{tr('Cek lencana travel', 'Check an agency badge')}</PillButton>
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
            <div className="empty">
              <span className="empty__icon"><Icon name="shield" size={28} /></span>
              <h3>{tr('Belum ada travel terverifikasi', 'No verified agency yet')}</h3>
              <p>{tr('Lencana muncul setelah travel menyelesaikan keberangkatan pertamanya dengan bukti lengkap.', 'A badge appears once an agency completes its first departure with complete proof.')}</p>
            </div>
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
