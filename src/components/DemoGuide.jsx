import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { useLang } from '../lib/i18n'
import { pilgrims } from '../lib/data'

// Panel melayang untuk lompat ke setiap alur saat demo
export default function DemoGuide() {
  const { tr } = useLang()
  const [open, setOpen] = useState(false)
  const siti = pilgrims.find((p) => p.id === 'siti')
  const darman = pilgrims.find((p) => p.id === 'darman')

  const flows = [
    {
      title: tr('Calon jamaah & keluarga', 'Pilgrims & family'),
      steps: [
        { to: '/', label: tr('Halaman utama', 'Home page') },
        { to: '/cek', label: tr('Masukkan kode dari WhatsApp', 'Enter code from WhatsApp') },
        { to: `/s/${siti.token}`, label: tr('Masuk sebagai Ibu Siti (lancar)', 'Sign in as Ibu Siti (on track)') },
        { to: `/s/${darman.token}`, label: tr('Masuk sebagai Pak Darman (terlambat)', 'Sign in as Pak Darman (overdue)') },
      ],
    },
    {
      title: tr('Cek travel (publik)', 'Check an agency (public)'),
      steps: [
        { to: '/ppiu', label: tr('Daftar PPIU & lencana', 'Agency list & badges') },
        { to: '/ppiu/al-hijrah', label: tr('Lencana terverifikasi', 'Verified badge') },
        { to: '/ppiu/barokah-mulia', label: tr('Lencana perlu perhatian', 'Needs-attention badge') },
        { to: '/ppiu/cahaya-ihram', label: tr('Lencana dicabut', 'Revoked badge') },
      ],
    },
    {
      title: 'PPIU',
      steps: [
        { to: '/mitra/daftar', label: tr('Daftar dengan nomor izin', 'Register with license number') },
        { to: '/mitra/masuk', label: tr('Masuk + 2FA', 'Sign in + 2FA') },
        { to: '/mitra', label: tr('Dasbor', 'Dashboard') },
        { to: '/mitra/grup/G-2611', label: tr('Grup & unggah bukti', 'Group & upload proof') },
        { to: '/mitra/grup/baru', label: tr('Buat grup baru', 'Create a group') },
      ],
    },
    {
      title: tr('Verifikator', 'Verifier'),
      steps: [
        { to: '/verifikator/masuk', label: tr('Masuk + 2FA', 'Sign in + 2FA') },
        { to: '/verifikator', label: tr('Antrean, cek bukti & batch on-chain', 'Queue, review & on-chain batches') },
      ],
    },
  ]

  return (
    <div className={'guide' + (open ? ' is-open' : '')}>
      {open && (
        <div className="guide__panel" role="dialog" aria-label={tr('Peta demo', 'Demo map')}>
          <div className="guide__head">
            <strong>{tr('Peta alur demo', 'Demo flow map')}</strong>
            <span>{tr('Klik untuk lompat ke layar mana pun', 'Jump to any screen')}</span>
          </div>
          {flows.map((f) => (
            <div key={f.title} className="guide__flow">
              <h5>{f.title}</h5>
              <ol>
                {f.steps.map((s) => (
                  <li key={s.to}>
                    <Link to={s.to} onClick={() => setOpen(false)}>{s.label}</Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
      <button className="guide__btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name={open ? 'x' : 'compass'} size={18} />
        {tr('Peta demo', 'Demo map')}
      </button>
    </div>
  )
}
