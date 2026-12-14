import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import QR from 'qrcode'
import Icon, { STATUS_ICON } from './Icon'
import { useLang } from '../lib/i18n'
import { STATUS_LABEL, BADGE_LABEL } from '../lib/data'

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

// Tombol kembali berbentuk kotak membulat, diletakkan sebaris dengan judul halaman
export function BackButton({ to, label }) {
  return (
    <Link to={to} className="backbtn" aria-label={label} title={label}>
      <Icon name="chevronLeft" size={20} stroke={2.2} />
    </Link>
  )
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

// Durasi animasi tutup modal; harus sama dengan .modal.is-closing di styles.css
const EXIT_MS = 120
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Menjalankan animasi tutup dulu, baru memanggil onDone (langsung bila pengguna memilih gerak dikurangi)
export function useClosing(onDone) {
  const [closing, setClosing] = useState(false)
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const timer = useRef(null)
  const started = useRef(false)
  useEffect(() => () => clearTimeout(timer.current), [])
  const close = useCallback((...args) => {
    // Klik kedua selama animasi tutup diabaikan, supaya aksinya tidak terjadi dua kali
    if (started.current) return
    started.current = true
    if (reducedMotion()) return doneRef.current(...args)
    setClosing(true)
    timer.current = setTimeout(() => doneRef.current(...args), EXIT_MS)
  }, [])
  return [closing, close]
}

// Fokus pindah ke dialog saat dibuka, lalu kembali ke tombol pembukanya saat ditutup
export function useDialogFocus(ref, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const opener = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => { if (opener && document.contains(opener)) opener.focus({ preventScroll: true }) }
  }, [ref, enabled])
}

export function Modal({ title, onClose, children, wide }) {
  const [closing, close] = useClosing(onClose)
  const boxRef = useRef(null)
  useDialogFocus(boxRef)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [close])
  return (
    <div className={'modal' + (closing ? ' is-closing' : '')} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={boxRef} tabIndex={-1} className={'modal__box' + (wide ? ' modal__box--wide' : '')}>
        <div className="modal__head">
          <h3>{title}</h3>
          <button className="iconbtn" onClick={() => close()} aria-label="Tutup"><Icon name="x" /></button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  )
}

// Konfirmasi sebelum aksi penting (keputusan verifikasi, catatan on-chain, dll.).
// Pemakaian: const [confirm, confirmDialog] = useConfirm()
//   if (!(await confirm({ title, message, details, confirmLabel, danger }))) return
// lalu render {confirmDialog} di halaman. Bisa tampil di atas Modal lain.
export function useConfirm() {
  const [req, setReq] = useState(null)
  const confirm = useCallback((opts) => new Promise((resolve) => setReq({ ...opts, resolve })), [])
  const answer = useCallback((ok) => setReq((r) => { r?.resolve(ok); return null }), [])
  return [confirm, req ? <ConfirmDialog {...req} onAnswer={answer} /> : null]
}

function ConfirmDialog({ title, message, details, extra, note, confirmLabel, danger, onAnswer }) {
  const { tr } = useLang()
  const [closing, close] = useClosing(onAnswer)
  const cancelRef = useRef(null)
  const okRef = useRef(null)
  useEffect(() => {
    const opener = document.activeElement
    // Aksi berbahaya: fokus awal di Batal, supaya Enter tidak langsung menyetujui
    ;(danger ? cancelRef : okRef).current?.focus()
    // Fase capture + stopImmediatePropagation: Escape hanya menutup dialog ini, bukan Modal di bawahnya
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(false) } }
    window.addEventListener('keydown', onKey, true)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prevOverflow
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [danger, close])
  // Portal ke body: dialog tetap di tengah layar walau dipanggil dari dalam Modal lain
  return createPortal(
    <div className={'modal modal--confirm' + (closing ? ' is-closing' : '')} role="alertdialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
      <div className="modal__box modal__box--confirm">
        <div className="modal__head"><h3>{title}</h3></div>
        <div className="modal__body">
          {message && <p>{message}</p>}
          {details?.length > 0 && (
            <dl className="kv">
              {details.map(([k, v]) => <div key={k} className="kv__row"><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
          {extra}
          {note && <p className="confirm__note"><Icon name="alert" size={15} /> {note}</p>}
          <div className="btnrow confirm__actions">
            <button ref={cancelRef} type="button" className="btn btn--ghost" onClick={() => close(false)}>{tr('Batal', 'Cancel')}</button>
            <button ref={okRef} type="button" className={'btn ' + (danger ? 'btn--danger' : 'btn--primary')} onClick={() => close(true)}>
              {confirmLabel || tr('Ya, lanjutkan', 'Yes, continue')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Salin ke papan klip. navigator.clipboard hanya ada di HTTPS/localhost dan bisa ditolak izinnya,
// jadi ada cadangan lewat textarea sementara (misalnya saat demo dibuka dari HP lewat http://IP-LAN).
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
    const prev = document.activeElement
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch { ok = false }
    ta.remove()
    prev?.focus?.({ preventScroll: true })
    return ok
  }
}

// Tombol salin dengan umpan balik "Tersalin" sesaat, supaya pengguna tahu salinannya berhasil
export function CopyButton({ text, label, className = 'btn btn--outline' }) {
  const { tr } = useLang()
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    if (!(await copyText(text))) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }
  return (
    <button type="button" className={className + (copied ? ' is-copied' : '')} onClick={copy}>
      <Icon key={copied ? 'ok' : 'copy'} name={copied ? 'check' : 'copy'} size={16} stroke={copied ? 2.4 : 1.8} />
      <span aria-live="polite">{copied ? tr('Tersalin', 'Copied') : label}</span>
    </button>
  )
}

// Hash panjang (66 karakter) ditampilkan pendek; tombol di sampingnya menyalin versi lengkapnya
export function ShortHash({ hash }) {
  const { tr } = useLang()
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!hash) return null
  const copy = async () => {
    if (!(await copyText(hash))) return
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1600)
  }
  return (
    <span className="shorthash">
      <code title={hash}>{hash.slice(0, 12)}…{hash.slice(-8)}</code>
      <button type="button" className={'iconbtn iconbtn--sm' + (copied ? ' is-copied' : '')} onClick={copy} aria-label={copied ? tr('Tersalin', 'Copied') : tr('Salin hash lengkap', 'Copy full hash')}>
        <Icon key={copied ? 'ok' : 'copy'} name={copied ? 'check' : 'copy'} size={15} stroke={copied ? 2.4 : 1.8} />
      </button>
    </span>
  )
}

// Daftar panjang (linimasa, riwayat lencana): tampilkan `limit` butir dulu, sisanya lewat tombol
export function useShowMore(items, limit = 10) {
  const { tr } = useLang()
  const [open, setOpen] = useState(false)
  const hidden = items.length - limit
  if (hidden <= 0) return [items, null]
  const button = (
    <button type="button" className={'showmore' + (open ? ' is-open' : '')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
      {open ? tr('Tampilkan lebih sedikit', 'Show less') : tr(`Tampilkan ${hidden} lainnya`, `Show ${hidden} more`)}
      <Icon name="chevron" size={16} stroke={2.2} />
    </button>
  )
  return [open ? items : items.slice(0, limit), button]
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

// QR sungguhan yang bisa dipindai, berisi `value` (misalnya URL halaman lencana)
export function QRCode({ value, size = 120, label = 'QR' }) {
  const modules = useMemo(() => QR.create(value, { errorCorrectionLevel: 'M' }).modules, [value])
  const n = modules.size
  const cells = []
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules.get(y, x)) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1" height="1" />)
    }
  }
  return (
    <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <g fill="#0f2421">{cells}</g>
    </svg>
  )
}

// Alamat publik halaman lencana travel, untuk QR di brosur
export const badgeUrl = (ppiuId) => `${window.location.origin}/ppiu/${ppiuId}`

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
