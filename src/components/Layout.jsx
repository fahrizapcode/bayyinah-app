import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { Logo, LangToggle, Toasts } from './ui'
import { useLang } from '../lib/i18n'
import { useStore } from '../lib/store'

export function Navbar({ dark }) {
  const { tr } = useLang()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])

  return (
    <header className={'nav' + (dark ? ' nav--dark' : '')}>
      <div className="nav__in container">
        <Link to="/" aria-label="Bayyinah"><Logo light={dark} /></Link>
        <nav className={'nav__links' + (open ? ' is-open' : '')}>
          <a href="/#cara-kerja">{tr('Cara kerja', 'How it works')}</a>
          <NavLink to="/ppiu">{tr('Cek travel', 'Check an agency')}</NavLink>
          <NavLink to="/cek">{tr('Status jamaah', 'Pilgrim status')}</NavLink>
          <NavLink to="/mitra/daftar">{tr('Untuk PPIU', 'For agencies')}</NavLink>
        </nav>
        <div className="nav__right">
          <LangToggle dark={dark} />
          <Link to="/mitra/masuk" className="nav__login">{tr('Masuk', 'Sign in')}</Link>
          <button className="iconbtn nav__burger" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            <Icon name={open ? 'x' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  const { tr } = useLang()
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo light />
          <p>{tr('Lapisan verifikasi independen untuk pemesanan umrah. Gratis untuk jamaah dan keluarga.', 'An independent verification layer for umrah bookings. Free for pilgrims and their families.')}</p>
          <p className="footer__ar" lang="ar">البيّنة</p>
        </div>
        <div>
          <h4>{tr('Jamaah', 'Pilgrims')}</h4>
          <Link to="/cek">{tr('Cek status saya', 'Check my status')}</Link>
          <Link to="/ppiu">{tr('Cek lencana travel', 'Check an agency badge')}</Link>
          <a href="/#cara-kerja">{tr('Cara kerja', 'How it works')}</a>
        </div>
        <div>
          <h4>PPIU</h4>
          <Link to="/mitra/daftar">{tr('Daftar sebagai mitra', 'Register your agency')}</Link>
          <Link to="/mitra/masuk">{tr('Masuk dasbor', 'Sign in to dashboard')}</Link>
          <Link to="/ppiu">{tr('Daftar lencana travel', 'Agency badge list')}</Link>
        </div>
        <div>
          <h4>{tr('Tim', 'Team')}</h4>
          <Link to="/verifikator/masuk">{tr('Konsol verifikator', 'Verifier console')}</Link>
        </div>
      </div>
      <div className="container footer__base">
        <span>© 2026 Bayyinah</span>
        <span>{tr('Bukan bagian dari Kementerian Haji dan Umrah. Tidak memegang dana jamaah.', 'Not part of the Ministry of Hajj and Umrah. Never holds pilgrim funds.')}</span>
      </div>
    </footer>
  )
}

// Kerangka halaman publik
export function PublicLayout() {
  const { toasts } = useStore()
  const loc = useLocation()
  useEffect(() => {
    if (!loc.hash) window.scrollTo(0, 0)
  }, [loc.pathname, loc.hash])
  const darkNav = loc.pathname === '/'
  return (
    <>
      <Navbar dark={darkNav} />
      <main>
        <Outlet />
      </main>
      <Footer />
      <Toasts items={toasts} />
    </>
  )
}

// Kerangka aplikasi (dasbor PPIU dan konsol verifikator); wajib masuk dengan peran yang sesuai
export function AppLayout({ role }) {
  const { tr } = useLang()
  const { toasts, session, setSession } = useStore()
  const loc = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  const user = session.staff?.user
  if (!user || user.role !== role) return <Navigate to={role === 'ppiu' ? '/mitra/masuk' : '/verifikator/masuk'} replace />

  const links =
    role === 'ppiu'
      ? [
          { to: '/mitra', icon: 'grid', label: tr('Ringkasan', 'Overview'), end: true },
          { to: '/mitra/grup/baru', icon: 'plus', label: tr('Buat grup', 'New group') },
          { to: '/ppiu/' + user.ppiuId, icon: 'shield', label: tr('Halaman lencana', 'Badge page') },
        ]
      : [{ to: '/verifikator', icon: 'layers', label: tr('Antrean bukti', 'Proof queue'), end: true }]

  const signOut = () => {
    setSession({ staff: null })
    navigate('/')
  }

  const initials = user.displayName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

  // Konsol verifikator hanya satu halaman: cukup bilah atas, tanpa sidebar
  if (role === 'verifier') {
    return (
      <div className="app app--top">
        <header className="apptop">
          <div className="apptop__in">
            <Link to="/" aria-label="Bayyinah"><Logo light /></Link>
            <span className="apptop__title">{tr('Konsol verifikator', 'Verifier console')}</span>
            <div className="apptop__right">
              <LangToggle dark />
              <span className="app__avatar" title={`${user.displayName} · ${user.email}`} aria-label={user.displayName}>{initials}</span>
              <button className="app__out" onClick={signOut} aria-label={tr('Keluar', 'Sign out')}><Icon name="logout" size={18} /><span className="apptop__outlabel" aria-hidden="true">{tr('Keluar', 'Sign out')}</span></button>
            </div>
          </div>
        </header>
        <div className="app__main">
          <Outlet />
        </div>
        <Toasts items={toasts} />
      </div>
    )
  }

  return (
    <div className="app">
      <aside className="app__side">
        <Link to="/"><Logo light /></Link>
        <div className="app__who">
          <span className="app__avatar">{initials}</span>
          <div>
            <strong>{user.displayName}</strong>
            <small>{role === 'ppiu' ? 'PPIU' : tr('Tim verifikasi', 'Verification team')} · {user.email}</small>
          </div>
        </div>
        <nav className="app__nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <Icon name={l.icon} size={18} />
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="app__foot">
          <LangToggle dark />
          <button className="app__out" onClick={signOut}><Icon name="logout" size={18} />{tr('Keluar', 'Sign out')}</button>
        </div>
      </aside>
      <div className="app__main">
        <Outlet />
      </div>
      <Toasts items={toasts} />
    </div>
  )
}
