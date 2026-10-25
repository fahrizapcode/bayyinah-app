import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Icon, { STATUS_ICON } from './Icon'
import { useLang } from '../lib/i18n'
import { STATUS_LABEL, BADGE_LABEL, fakeHash } from '../lib/data'

// light: versi putih untuk latar gelap
export function Logo({ light }) {
  return <img className="logo" src={light ? '/images/logo-light.png' : '/images/logo.png'} alt="Bayyinah" width="1066" height="334" />
}

// Tombol pil dengan lingkaran panah di kanan, mengikuti desain referensi
export function PillButton({ to, onClick, children, variant = 'gold', type = 'button', icon = 'arrow', disabled, className = '' }) {
  const cls = `pill pill--${variant} ${className}`
  const inner = (
    <>
      <span>{children}</span>
      <span className="pill__dot"><Icon name={icon} size={15} stroke={2.2} /></span>
    </>
  )
  if (to) return <Link to={to} className={cls}>{inner}</Link>
  return <button type={type} onClick={onClick} className={cls} disabled={disabled}>{inner}</button>
}

export function StatusPill({ status, large }) {
  const { pick } = useLang()
  return (
    <span className={`status status--${status}` + (large ? ' status--lg' : '')}>
      <Icon name={STATUS_ICON[status]} size={large ? 18 : 14} stroke={2.4} />
      {pick(STATUS_LABEL[status])}
    </span>
  )
}

export function BadgeChip({ badge }) {
  const { pick } = useLang()
  const icon = { verified: 'shield', attention: 'alert', revoked: 'x', new: 'clock' }[badge]
  return (
    <span className={`badge badge--${badge}`}>
      <Icon name={icon} size={14} stroke={2.2} />
      {pick(BADGE_LABEL[badge])}
    </span>
  )
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal__box' + (wide ? ' modal__box--wide' : '')}>
        <div className="modal__head">
          <h3>{title}</h3>
          <button className="iconbtn" onClick={onClose} aria-label="Tutup"><Icon name="x" /></button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  )
}

export function Progress({ value, total, tone = 'green' }) {
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <div className={`progress progress--${tone}`} role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
      <span style={{ width: pct + '%' }} />
    </div>
  )
}

export function HashLine({ hash }) {
  if (!hash) return null
  return (
    <code className="hash" title={hash}>
      <Icon name="hash" size={13} />
      {hash.slice(0, 10)}…{hash.slice(-6)}
    </code>
  )
}

// QR tiruan yang stabil; di produk asli diganti QR sungguhan ke halaman verifikasi
export function FakeQR({ seed, size = 120 }) {
  const n = 21
  const h = fakeHash(seed) + fakeHash(seed + 'b') + fakeHash(seed + 'c') + fakeHash(seed + 'd') + fakeHash(seed + 'e') + fakeHash(seed + 'f') + fakeHash(seed + 'g')
  const cells = []
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue
      if (parseInt(h[(y * n + x) % h.length], 16) % 2) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />)
    }
  }
  const eye = (x, y) => (
    <g key={'e' + x + y}>
      <rect x={x} y={y} width="7" height="7" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" />
    </g>
  )
  return (
    <svg className="qr" viewBox={`-1 -1 ${n + 2} ${n + 2}`} width={size} height={size} role="img" aria-label="QR">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      <g fill="#0f2421">{cells}{eye(0, 0)}{eye(n - 7, 0)}{eye(0, n - 7)}</g>
    </svg>
  )
}

export function Toasts({ items }) {
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="toast"><Icon name="check" size={16} stroke={2.4} />{t.text}</div>
      ))}
    </div>
  )
}

export function LangToggle({ dark }) {
  const { lang, setLang } = useLang()
  return (
    <div className={'langtoggle' + (dark ? ' langtoggle--dark' : '')} role="group" aria-label="Bahasa / Language">
      <Icon name="globe" size={16} />
      {['id', 'en'].map((l) => (
        <button key={l} className={lang === l ? 'is-on' : ''} onClick={() => setLang(l)} aria-pressed={lang === l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

// Tampilan saat data dimuat atau gagal dimuat
export function LoadState({ res, children }) {
  const { tr } = useLang()
  if (res.loading && !res.data) return <div className="loadstate" aria-busy="true"><span className="spinner" />{tr('Memuat…', 'Loading…')}</div>
  if (res.error) {
    return (
      <div className="loadstate loadstate--error" role="alert">
        <Icon name="alert" size={20} />
        <p>{res.error.message}</p>
        <button className="btn btn--outline" onClick={res.reload}>{tr('Coba lagi', 'Try again')}</button>
      </div>
    )
  }
  return children
}

export function Disclaimer() {
  const { tr } = useLang()
  return (
    <p className="disclaimer">
      <Icon name="shield" size={16} />
      {tr(
        'Lencana dan status berarti bukti pemesanan sudah dicek pada tanggal yang tertera, bukan jaminan keberangkatan. Bayyinah tidak memegang dana jamaah dan bukan bagian dari Kementerian Haji dan Umrah.',
        'Badges and statuses mean booking proof was checked on the date shown, not a guarantee of departure. Bayyinah never holds pilgrim funds and is not part of the Ministry of Hajj and Umrah.'
      )}
    </p>
  )
}
