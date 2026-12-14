import { useId } from 'react'

// Ornamen bintang delapan (girih), dijiplak dari ilustrasi tim. Warnanya ikut currentColor.
export default function Ornament({ className = '' }) {
  return (
    <svg className={className} viewBox="-101 -101 202 202" aria-hidden="true" focusable="false">
      <path fill="currentColor" fillRule="evenodd" d="M-0.2 71.8 L-14.4 85.9 L0.3 100.0 L14.4 85.8ZM26.5 63.8 L26.4 70.7 L29.4 70.8 L31.4 68.6ZM-26.5 63.8 L-31.5 68.6 L-29.5 71.0 L-26.5 70.7ZM16.8 54.5 L2.9 68.9 L17.2 82.9 L25.0 75.1 L22.4 74.5 L22.4 59.7ZM-17.3 54.5 L-22.4 59.8 L-22.4 74.7 L-25.0 75.4 L-16.9 82.9 L-3.0 68.5ZM71.0 50.6 L50.5 50.8 L50.7 71.1 L71.0 71.0ZM26.5 50.6 L26.4 57.9 L36.7 68.2 L35.5 70.8 L46.2 70.9 L46.5 50.8ZM21.4 50.5 L20.3 51.8 L22.2 53.7 L22.4 50.9ZM-14.3 51.8 L0.2 65.8 L14.4 51.5 L13.0 50.5 L-13.1 50.5ZM-20.6 50.8 L-22.2 50.8 L-22.2 53.3 L-20.4 52.1ZM-46.3 50.6 L-46.4 70.7 L-35.8 71.0 L-36.8 68.2 L-26.5 57.9 L-26.5 50.7ZM-50.6 50.6 L-71.0 50.8 L-70.9 71.0 L-50.5 70.9ZM1.8 39.5 L2.1 46.4 L9.1 46.4ZM-1.9 39.5 L-9.2 46.4 L-2.1 46.5ZM-26.6 29.5 L-31.4 34.2 L-26.8 39.4ZM26.5 29.3 L26.7 39.4 L31.3 34.2ZM63.9 26.6 L68.7 31.4 L71.0 29.4 L70.9 26.5ZM50.8 26.5 L50.7 46.2 L70.8 46.6 L71.1 35.6 L68.5 36.9 L57.9 26.4ZM46.5 26.5 L44.7 26.6 L26.5 44.7 L26.5 46.6 L46.2 46.6ZM29.6 26.5 L34.2 31.2 L39.3 26.8ZM-39.4 26.8 L-34.2 31.4 L-29.5 26.6ZM-46.4 26.5 L-46.3 46.6 L-26.5 46.6 L-26.6 44.7 L-44.7 26.6ZM-50.7 26.5 L-57.9 26.5 L-68.2 36.8 L-70.8 35.6 L-70.9 46.2 L-50.8 46.6ZM-63.8 26.5 L-70.7 26.5 L-70.8 29.5 L-68.6 31.5ZM-50.8 20.6 L-51.9 20.4 L-53.3 22.2 L-50.8 22.2ZM50.9 20.5 L51.0 22.2 L53.6 22.2 L52.0 20.4ZM-2.1 5.4 L-22.3 25.5 L-22.4 43.2 L-19.1 46.7 L-14.7 46.4 L-1.9 33.3ZM1.8 5.0 L2.0 33.2 L14.6 46.2 L19.0 46.7 L22.4 43.3 L22.4 25.1ZM68.4 3.0 L54.4 17.1 L59.9 22.3 L74.6 22.4 L75.4 25.1 L82.9 17.1ZM-68.5 3.0 L-82.9 16.9 L-75.0 25.1 L-73.9 22.3 L-59.8 22.4 L-54.7 17.6ZM39.9 2.1 L46.4 8.8 L46.4 2.1ZM-46.5 19.2 L-43.2 22.4 L-25.2 22.4 L-5.4 2.1 L-33.2 2.1 L-46.2 14.7ZM46.6 19.1 L46.3 14.7 L33.2 1.9 L5.3 2.1 L25.4 22.3 L43.1 22.4ZM-39.5 1.9 L-46.4 2.2 L-46.3 9.1ZM46.3 -9.1 L39.8 -2.2 L46.5 -2.4ZM-46.3 -9.3 L-46.3 -2.2 L-39.9 -2.2ZM-51.8 -14.2 L-65.8 0.3 L-51.5 14.2 L-50.5 12.4 L-50.5 -13.0ZM51.1 -14.3 L50.6 13.0 L51.7 14.2 L65.7 -0.2ZM85.7 -14.4 L71.8 0.3 L86.1 14.4 L100.0 -0.3ZM-85.7 -14.4 L-100.0 -0.3 L-86.0 14.4 L-71.8 0.1ZM51.0 -20.3 L53.6 -22.2 L50.8 -22.3ZM46.6 -19.0 L43.2 -22.4 L25.3 -22.4 L5.3 -2.4 L33.3 -2.1 L46.3 -14.6ZM-46.4 -19.5 L-46.2 -14.6 L-33.4 -2.1 L-5.2 -2.3 L-25.1 -22.4 L-43.3 -22.4ZM-53.7 -22.2 L-51.9 -20.3 L-50.8 -20.5 L-50.7 -22.3ZM75.4 -25.0 L74.4 -22.4 L59.6 -22.4 L54.6 -17.5 L68.5 -3.0 L82.9 -17.0ZM-75.0 -25.0 L-83.0 -17.0 L-68.5 -2.9 L-54.5 -17.2 L-59.3 -22.3 L-74.1 -22.4ZM29.4 -26.5 L39.3 -26.7 L34.1 -31.3ZM-39.4 -26.7 L-29.3 -26.5 L-34.1 -31.4ZM-71.0 -29.5 L-70.7 -26.4 L-63.5 -26.5 L-68.6 -31.4ZM71.0 -29.3 L68.7 -31.6 L63.7 -26.5 L70.9 -26.4ZM26.7 -39.3 L26.5 -29.4 L31.3 -34.1ZM-26.8 -39.3 L-31.4 -34.1 L-26.6 -29.4ZM50.8 -46.4 L50.8 -26.4 L57.8 -26.4 L68.4 -36.9 L71.1 -35.5 L70.8 -46.5ZM26.5 -46.5 L26.4 -45.1 L45.1 -26.4 L46.5 -26.5 L46.5 -46.2ZM19.0 -46.6 L14.6 -46.2 L1.8 -33.2 L2.0 -5.3 L22.4 -25.3 L22.4 -43.2ZM8.9 -46.5 L2.0 -46.4 L2.0 -39.8ZM-9.2 -46.3 L-2.1 -39.9 L-2.2 -46.3ZM-19.1 -46.6 L-22.4 -43.1 L-22.4 -25.1 L-2.1 -5.3 L-1.9 -33.2 L-14.7 -46.3ZM-26.5 -46.5 L-46.3 -46.5 L-46.4 -26.4 L-44.7 -26.5 L-26.6 -44.7ZM-70.8 -46.4 L-70.8 -35.6 L-68.2 -36.7 L-57.9 -26.4 L-50.6 -26.5 L-50.8 -46.5ZM22.2 -53.6 L20.4 -51.7 L21.5 -50.6 L22.4 -51.1ZM-22.2 -53.6 L-22.2 -50.7 L-20.1 -51.1ZM-14.2 -51.7 L-13.0 -50.6 L12.9 -50.6 L14.1 -51.4 L0.2 -65.7ZM35.7 -70.9 L36.7 -68.1 L26.4 -57.8 L26.4 -50.8 L46.2 -50.7 L46.4 -70.7ZM29.5 -70.9 L26.4 -70.6 L26.5 -63.7 L31.4 -68.5ZM-29.5 -70.7 L-31.4 -68.7 L-26.5 -63.7 L-26.5 -70.6ZM-46.2 -70.8 L-46.4 -50.8 L-26.6 -50.7 L-26.4 -57.9 L-37.0 -68.5 L-35.6 -70.7ZM50.7 -71.0 L50.6 -50.6 L70.8 -50.4 L71.0 -70.9ZM-70.9 -70.9 L-70.9 -50.6 L-50.6 -50.5 L-50.5 -70.8ZM17.0 -82.9 L2.8 -68.7 L17.5 -54.6 L22.4 -59.6 L22.4 -74.4 L25.0 -75.4ZM-17.5 -82.9 L-25.0 -75.1 L-22.4 -74.6 L-22.4 -59.7 L-17.0 -54.6 L-3.0 -68.9ZM-0.3 -100.0 L-14.4 -85.7 L0.3 -71.8 L14.4 -86.1Z" />
    </svg>
  )
}

// Bintang dua persegi dengan bunga delapan kelopak, dari aset ornamen yang dipilih tim.
export function Rosette({ className = '' }) {
  return (
    <svg className={className} viewBox="-147.9 -147.9 295.8 295.8" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="11">
        <rect x="-100" y="-100" width="200" height="200" /><rect x="-100" y="-100" width="200" height="200" transform="rotate(45)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(0)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(45)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(90)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(135)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(180)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(225)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(270)" /><path d="M0 0 C11.3 -45.9 94.0 -44.2 94.0 0 C94.0 44.2 11.3 45.9 0 0Z" transform="rotate(315)" />
      </g>
    </svg>
  )
}

// Titik-titik bintang n sudut berpusat di (cx, cy): ujung di jari-jari R, lekuk di jari-jari r
function starPoints(n, R, r, rot = 0, cx = 0, cy = 0) {
  const pts = []
  for (let i = 0; i < 2 * n; i++) {
    const rad = i % 2 ? r : R
    const t = (Math.PI * i) / n + rot - Math.PI / 2
    pts.push(`${(cx + rad * Math.cos(t)).toFixed(2)},${(cy + rad * Math.sin(t)).toFixed(2)}`)
  }
  return pts.join(' ')
}

// Bintang delapan dari dua persegi: lekuknya di R * cos45 / cos22,5
const octa = (R, cx, cy) => starPoints(8, R, R * 0.7654, Math.PI / 8, cx, cy)

function polygon(n, R, rot = 0) {
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n + rot
    pts.push(`${(R * Math.cos(t)).toFixed(2)},${(R * Math.sin(t)).toFixed(2)}`)
  }
  return pts.join(' ')
}

// Delapan bintang kecil mengelilingi roda bergerigi dengan segi enam di tengah
const RING_STARS = Array.from({ length: 8 }, (_, k) => {
  const t = (k * Math.PI) / 4 - Math.PI / 2
  const cx = 70 * Math.cos(t)
  const cy = 70 * Math.sin(t)
  return { outer: octa(28, cx, cy), hole: octa(19, cx, cy), core: starPoints(8, 10, 6.5, 0, cx, cy) }
})
const RING_HUB = {
  gear: starPoints(24, 46, 42.5),
  hex: polygon(6, 31, Math.PI / 6),
  hexRing: polygon(6, 19, Math.PI / 6),
  hexHole: polygon(6, 12, Math.PI / 6),
}

// Lingkaran bintang, dari aset ornamen yang dipilih tim.
export function StarRing({ className = '' }) {
  const id = `starring-${useId().replace(/:/g, '')}`
  return (
    <svg className={className} viewBox="-101 -101 202 202" aria-hidden="true" focusable="false">
      <defs>
        <mask id={id}>
          {RING_STARS.map((s, i) => (
            <g key={i}>
              <polygon points={s.outer} fill="#fff" />
              <polygon points={s.hole} fill="#000" />
              <polygon points={s.core} fill="#fff" />
            </g>
          ))}
          <polygon points={RING_HUB.gear} fill="#fff" />
          <polygon points={RING_HUB.hex} fill="#000" />
          <polygon points={RING_HUB.hexRing} fill="#fff" />
          <polygon points={RING_HUB.hexHole} fill="#000" />
        </mask>
      </defs>
      <rect x="-101" y="-101" width="202" height="202" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  )
}

// Sepuluh persegi berputar, cincin zigzag, dan bunga di tengah
const MANDALA = {
  squares: Array.from({ length: 10 }, (_, k) => k * 9),
  petals: Array.from({ length: 6 }, (_, k) => k * 30),
  band: [starPoints(20, 66, 56), starPoints(20, 58, 48), starPoints(20, 52, 43), starPoints(20, 45, 37)],
  star: starPoints(8, 15, 11),
  core: starPoints(8, 9, 6.5),
}

// Mandala persegi berputar, dari aset ornamen yang dipilih tim.
export function Mandala({ className = '' }) {
  const id = `mandala-${useId().replace(/:/g, '')}`
  const [b1, b2, b3, b4] = MANDALA.band
  return (
    <svg className={className} viewBox="-101 -101 202 202" aria-hidden="true" focusable="false">
      <defs>
        <mask id={id}>
          <g fill="none" stroke="#fff" strokeWidth="2.4">
            {MANDALA.squares.map((a) => (
              <rect key={a} x="-70" y="-70" width="140" height="140" transform={`rotate(${a})`} />
            ))}
          </g>
          <polygon points={b1} fill="#fff" />
          <polygon points={b2} fill="#000" />
          <polygon points={b3} fill="#fff" />
          <polygon points={b4} fill="#000" />
          <g fill="none" stroke="#fff" strokeWidth="2.2">
            {MANDALA.petals.map((a) => (
              <ellipse key={a} rx="27" ry="9" transform={`rotate(${a})`} />
            ))}
            <polygon points={MANDALA.star} />
          </g>
          <polygon points={MANDALA.core} fill="#fff" />
          <circle r="3.5" fill="#000" />
        </mask>
      </defs>
      <rect x="-101" y="-101" width="202" height="202" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  )
}
