import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon'
import { Logo, LangToggle, Toasts, useClosing, useDialogFocus } from './ui'
import { useLang } from '../lib/i18n'
import { useStore } from '../lib/store'

function NavLinks({ tr }) {
  return (
    <>
      <a href="/#cara-kerja">{tr('Cara kerja', 'How it works')}</a>
      <NavLink to="/ppiu">{tr('Cek travel', 'Check an agency')}</NavLink>
      <NavLink to="/cek">{tr('Status jamaah', 'Pilgrim status')}</NavLink>
      <NavLink to="/mitra/daftar">{tr('Untuk PPIU', 'For agencies')}</NavLink>
    </>
  )
}

// Tombol pojok kanan halaman publik: "Masuk" bila belum login,
// atau profil PPIU/verifikator yang membawa kembali ke dasbornya bila sesi masih aktif
function AccountLink({ className = '', onClick }) {
  const { tr } = useLang()
  const { session } = useStore()
  const user = session.staff?.user
  if (!user) return <Link to="/masuk" className={'nav__login ' + className} onClick={onClick}>{tr('Masuk', 'Sign in')}</Link>
  const ppiu = user.role === 'ppiu'
  const name = user.displayName || user.email || ''
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?'
  const label = ppiu ? tr('Dasbor PPIU', 'Agency dashboard') : tr('Konsol verifikator', 'Verifier console')
  return (
    <Link to={ppiu ? '/mitra' : '/verifikator'} className={'nav__login nav__profile ' + className} onClick={onClick} title={name} aria-label={`${label} · ${name}`}>
      <span className="nav__avatar" aria-hidden="true">{initials}</span>
      <span>{label}</span>
    </Link>
  )
}

// Menu HP: panel samping dari kanan dengan latar gelap; tutup lewat Esc, klik latar, atau pindah halaman
function NavDrawer({ onClose }) {
  const { tr } = useLang()
  const [closing, close] = useClosing(onClose)
  const panelRef = useRef(null)
  useDialogFocus(panelRef)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [close])
  // Lewat portal: .nav memakai backdrop-filter, yang akan mengurung elemen position:fixed di dalamnya
  return createPortal(
    <div className={'drawer' + (closing ? ' is-closing' : '')} role="dialog" aria-modal="true" aria-label="Menu" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="drawer__panel" ref={panelRef} tabIndex={-1}>
        <div className="drawer__head">
          <Logo />
          <button className="iconbtn" onClick={() => close()} aria-label={tr('Tutup menu', 'Close menu')}><Icon name="x" /></button>
        </div>
        <nav className="drawer__links" onClick={(e) => e.target.closest('a') && close()}>
          <NavLinks tr={tr} />
        </nav>
        <div className="drawer__foot">
          <LangToggle />
          <AccountLink className="drawer__login" onClick={() => close()} />
        </div>
      </div>
    </div>,
    document.body
  )
}

export function Navbar({ dark }) {
  const { tr } = useLang()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname, loc.hash])

  return (
    <header className={'nav' + (dark ? ' nav--dark' : '')}>
      <div className="nav__in container">
        <Link to="/" aria-label="Bayyinah"><Logo light={dark} /></Link>
        <nav className="nav__links">
          <NavLinks tr={tr} />
        </nav>
        <div className="nav__right">
          <LangToggle dark={dark} />
          <AccountLink />
          <button className="iconbtn nav__burger" onClick={() => setOpen(true)} aria-label="Menu" aria-expanded={open}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
      {open && <NavDrawer onClose={() => setOpen(false)} />}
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
          <Link to="/masuk">{tr('Masuk dasbor', 'Sign in to dashboard')}</Link>
          <Link to="/ppiu">{tr('Daftar lencana travel', 'Agency badge list')}</Link>
        </div>
        <div>
          <h4>{tr('Tim', 'Team')}</h4>
          <Link to="/masuk?peran=verifikator">{tr('Konsol verifikator', 'Verifier console')}</Link>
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
  if (!user || user.role !== role) return <Navigate to={role === 'ppiu' ? '/masuk' : '/masuk?peran=verifikator'} replace />

  const signOut = () => {
    setSession({ staff: null })
    navigate('/')
  }

  // Dasbor PPIU dan konsol verifikator memakai bilah atas, tanpa sidebar.
  // PPIU: tombol "Buat grup" sudah ada di Ringkasan, jadi bilah atas cukup berisi tautan ke halaman lencana.
  const home = role === 'ppiu' ? '/mitra' : '/verifikator'
  return (
    <div className="app app--top">
      <header className="apptop">
        <div className="apptop__in">
          <Link to="/" aria-label="Bayyinah"><Logo light /></Link>
          <Link to={home} className="apptop__title">{role === 'ppiu' ? tr('Dasbor PPIU', 'Agency dashboard') : tr('Konsol verifikator', 'Verifier console')}</Link>
          <div className="apptop__right">
            {role === 'ppiu' && (
              <Link to={'/ppiu/' + user.ppiuId} className="apptop__link">
                <Icon name="shield" size={17} /><span>{tr('Halaman lencana', 'Badge page')}</span>
              </Link>
            )}
            <LangToggle dark />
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
