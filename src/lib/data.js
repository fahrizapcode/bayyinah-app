// Contoh data untuk prototipe. Semua nama travel dan jamaah fiktif.

export const TODAY = '2026-10-25'

export const PROOF_TYPES = ['ticket', 'makkah', 'madinah', 'visa']

export const PROOF_LABEL = {
  ticket: { id: 'Tiket pergi-pulang', en: 'Return flight ticket' },
  makkah: { id: 'Hotel Makkah', en: 'Makkah hotel' },
  madinah: { id: 'Hotel Madinah', en: 'Madinah hotel' },
  visa: { id: 'Visa umrah', en: 'Umrah visa' },
}

export const PROOF_SOURCE = {
  ticket: { id: 'Situs maskapai, dengan kode booking dan nama sesuai paspor', en: 'Airline website, using booking code and passport name' },
  makkah: { id: 'QR kontrak elektronik di Nusuk Masar', en: 'Electronic contract QR on Nusuk Masar' },
  madinah: { id: 'QR kontrak elektronik di Nusuk Masar', en: 'Electronic contract QR on Nusuk Masar' },
  visa: { id: 'Status visa per jamaah', en: 'Visa status per pilgrim' },
}

export const STATUS_LABEL = {
  waiting: { id: 'Menunggu bukti', en: 'Awaiting proof' },
  checking: { id: 'Sedang dicek', en: 'Being checked' },
  verified: { id: 'Terverifikasi', en: 'Verified' },
  late: { id: 'Terlambat', en: 'Overdue' },
  rejected: { id: 'Ditolak', en: 'Rejected' },
}

export const BADGE_LABEL = {
  verified: { id: 'Terverifikasi', en: 'Verified' },
  attention: { id: 'Perlu perhatian', en: 'Needs attention' },
  revoked: { id: 'Dicabut', en: 'Revoked' },
  new: { id: 'Belum ada riwayat', en: 'No history yet' },
}

export const BADGE_RULE = {
  verified: { id: 'Semua grup aktif punya bukti lengkap sesuai batas waktu.', en: 'Every active group has complete proof within its deadlines.' },
  attention: { id: 'Ada bukti yang melewati batas waktu di salah satu grup.', en: 'At least one group has proof past its deadline.' },
  revoked: { id: 'Bukti terbukti palsu, atau grup gagal berangkat karena pemesanan tidak ada.', en: 'Proof was found to be fake, or a group failed to depart because nothing was booked.' },
  new: { id: 'Travel baru, belum ada grup yang selesai berangkat.', en: 'New agency, no group has completed a trip yet.' },
}

export const REJECT_REASONS = [
  { id: 'Nama di pemesanan tidak sama dengan paspor', en: 'Name on booking does not match passport' },
  { id: 'Kode booking tidak ditemukan di maskapai', en: 'Booking code not found at the airline' },
  { id: 'Tanggal tidak sesuai jadwal grup', en: 'Dates do not match the group schedule' },
  { id: 'QR kontrak tidak valid atau kedaluwarsa', en: 'Contract QR is invalid or expired' },
  { id: 'Jumlah kamar kurang dari jumlah jamaah', en: 'Fewer rooms than pilgrims' },
  { id: 'Dokumen tidak terbaca', en: 'Document is unreadable' },
]

export const VERIFIERS = { v03: 'Verifikator #03', v07: 'Verifikator #07' }

// Hash palsu yang stabil, untuk menggambarkan catatan on-chain
export function fakeHash(seed) {
  let h = 2166136261
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  let out = ''
  for (let i = 0; i < 64; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    out += ((h >>> 0) % 16).toString(16)
  }
  return out
}

export const ppius = [
  { id: 'al-hijrah', name: 'Al-Hijrah Wisata', city: 'Bandung', license: '91204011234', since: 2014, badge: 'verified', checkedAt: '2026-10-24', groupsDone: 14, pilgrimsVerified: 612 },
  { id: 'barokah-mulia', name: 'Barokah Mulia Tour', city: 'Tasikmalaya', license: '91206020871', since: 2017, badge: 'attention', checkedAt: '2026-10-24', groupsDone: 9, pilgrimsVerified: 287 },
  { id: 'rahmah-safar', name: 'Rahmah Safar', city: 'Bogor', license: '91201030552', since: 2011, badge: 'verified', checkedAt: '2026-10-23', groupsDone: 21, pilgrimsVerified: 944 },
  { id: 'nur-arafah', name: 'Nur Arafah Travel', city: 'Cirebon', license: '91209050117', since: 2025, badge: 'new', checkedAt: '2026-10-22', groupsDone: 0, pilgrimsVerified: 38 },
  { id: 'cahaya-ihram', name: 'Cahaya Ihram', city: 'Bekasi', license: '91216070349', since: 2016, badge: 'revoked', checkedAt: '2026-09-02', groupsDone: 6, pilgrimsVerified: 174 },
  { id: 'multazam', name: 'Multazam Amanah', city: 'Garut', license: '91205010623', since: 2019, badge: 'verified', checkedAt: '2026-10-24', groupsDone: 11, pilgrimsVerified: 401 },
]

export const badgeHistory = {
  'al-hijrah': [
    { at: '2026-10-24T09:00', badge: 'verified', note: { id: 'Grup Desember: bukti tiket dan hotel lengkap', en: 'December group: ticket and hotel proof complete' } },
    { at: '2026-10-02T14:10', badge: 'verified', note: { id: 'Grup Oktober selesai berangkat dan pulang', en: 'October group departed and returned' } },
    { at: '2026-06-11T10:30', badge: 'verified', note: { id: 'Lencana pertama diterbitkan', en: 'First badge issued' } },
  ],
  'barokah-mulia': [
    { at: '2026-10-07T08:00', badge: 'attention', note: { id: 'Hotel grup November belum ada bukti pada H-45', en: 'November group hotel had no proof at D-45' } },
    { at: '2026-08-19T11:20', badge: 'verified', note: { id: 'Grup Agustus selesai berangkat dan pulang', en: 'August group departed and returned' } },
  ],
  'cahaya-ihram': [
    { at: '2026-09-02T16:45', badge: 'revoked', note: { id: 'Kontrak hotel yang diunggah tidak ditemukan di Nusuk Masar', en: 'Uploaded hotel contract was not found on Nusuk Masar' } },
    { at: '2026-05-14T09:00', badge: 'verified', note: { id: 'Lencana pertama diterbitkan', en: 'First badge issued' } },
  ],
}

export const groups = [
  {
    id: 'G-2611', ppiuId: 'al-hijrah',
    name: { id: 'Umrah Reguler Desember', en: 'December Regular Umrah' },
    depart: '2026-12-08', return: '2026-12-17',
    airline: 'Saudia', flight: 'SV 817 CGK–JED', pnr: 'K7Q2MX',
    hotelMakkah: 'Hotel Zamzam Ajyad', hotelMadinah: 'Hotel Nur Al Madinah',
    nights: { makkah: 5, madinah: 3 }, price: 32900000,
    thresholds: { ticket: 60, makkah: 45, madinah: 45, visa: 10 },
  },
  {
    id: 'G-2701', ppiuId: 'al-hijrah',
    name: { id: 'Umrah Liburan Sekolah Januari', en: 'January School Holiday Umrah' },
    depart: '2027-01-19', return: '2027-01-28',
    airline: 'Garuda Indonesia', flight: 'GA 980 CGK–JED', pnr: 'GX4P9L',
    hotelMakkah: 'Hotel Dar Al Tawhid', hotelMadinah: 'Hotel Andalus Madinah',
    nights: { makkah: 5, madinah: 3 }, price: 34500000,
    thresholds: { ticket: 60, makkah: 45, madinah: 45, visa: 10 },
  },
  {
    id: 'G-2610', ppiuId: 'al-hijrah',
    name: { id: 'Umrah Reguler Oktober', en: 'October Regular Umrah' },
    depart: '2026-10-03', return: '2026-10-12',
    airline: 'Saudia', flight: 'SV 817 CGK–JED', pnr: 'R2M8TQ',
    hotelMakkah: 'Hotel Zamzam Ajyad', hotelMadinah: 'Hotel Nur Al Madinah',
    nights: { makkah: 5, madinah: 3 }, price: 31900000, completed: true,
    thresholds: { ticket: 60, makkah: 45, madinah: 45, visa: 10 },
  },
  {
    id: 'G-B1120', ppiuId: 'barokah-mulia',
    name: { id: 'Umrah Akhir Tahun', en: 'Year-end Umrah' },
    depart: '2026-11-20', return: '2026-11-29',
    airline: 'Lion Air', flight: 'JT 112 KNO–JED', pnr: 'LQ7W3N',
    hotelMakkah: 'Hotel Al Kiswah Makkah', hotelMadinah: 'Hotel Taibah Madinah',
    nights: { makkah: 5, madinah: 3 }, price: 29500000,
    thresholds: { ticket: 60, makkah: 45, madinah: 45, visa: 10 },
  },
]

// status per bukti: [ticket, makkah, madinah, visa]
const P = { v: 'verified', c: 'checking', w: 'waiting', r: 'rejected' }
const seed = [
  ['siti', 'Siti Aminah', 'SITI AMINAH BINTI KOSIM', '081234504471', 'G-2611', 'vvcw', 24500000,
    [{ name: 'Rizky Ramadhan', relation: { id: 'Anak', en: 'Son' }, phone: '0857****2290' }]],
  ['ahmad', 'Ahmad Fauzi', 'AHMAD FAUZI', '081320117785', 'G-2611', 'vvvw', 32900000, []],
  ['nurhayati', 'Nurhayati', 'NURHAYATI BINTI SALEH', '085721330918', 'G-2611', 'vvvw', 32900000, []],
  ['dedi', 'Dedi Supriadi', 'DEDI SUPRIADI', '082118842210', 'G-2611', 'vcvw', 28000000, []],
  ['euis', 'Euis Komariah', 'EUIS KOMARIAH', '081394420176', 'G-2611', 'vvvw', 32900000, []],
  ['hendra', 'Hendra Gunawan', 'HENDRA GUNAWAN', '087822045531', 'G-2611', 'vvvw', 30000000, []],
  ['yuyun', 'Yuyun Wahyuni', 'YUYUN WAHYUNI', '081223378804', 'G-2611', 'vvvw', 32900000, []],
  ['asep', 'Asep Saepudin', 'ASEP SAEPUDIN', '085659021147', 'G-2611', 'vvcw', 25000000, []],
  ['farhan', 'Farhan Maulana', 'FARHAN MAULANA', '081211450036', 'G-2701', 'cwww', 15000000, []],
  ['laila', 'Laila Rahmawati', 'LAILA RAHMAWATI', '081388716642', 'G-2701', 'rwww', 10000000, []],
  ['zahra', 'Zahra Putri', 'ZAHRA PUTRI', '085312298870', 'G-2701', 'cwww', 12000000, []],
  ['ujang', 'Ujang Saputra', 'UJANG SAPUTRA', '082217735514', 'G-2610', 'vvvv', 31900000, []],
  ['darman', 'Darman Sulaeman', 'DARMAN BIN SULAEMAN', '081297760023', 'G-B1120', 'vwwc', 29500000,
    [{ name: 'Wulan Sari', relation: { id: 'Anak', en: 'Daughter' }, phone: '0813****5571' }]],
  ['tati', 'Tati Suryati', 'TATI SURYATI', '085224410098', 'G-B1120', 'vwww', 26000000, []],
]

function proofRef(type, g, jamaahName) {
  if (type === 'ticket') return `${g.pnr} · ${g.flight}`
  if (type === 'makkah' || type === 'madinah') {
    const hotel = type === 'makkah' ? g.hotelMakkah : g.hotelMadinah
    const n = g.nights[type]
    return { id: `${hotel} · ${n} malam`, en: `${hotel} · ${n} nights` }
  }
  return `6${String(jamaahName.length * 7919).padStart(9, '0')}`
}

const UPLOAD_DAY = { ticket: '2026-09-28', makkah: '2026-10-14', madinah: '2026-10-20', visa: '2026-10-24' }
const CHECK_DAY = { ticket: '2026-09-30', makkah: '2026-10-16', madinah: '2026-10-22', visa: '2026-10-25' }

export const pilgrims = seed.map(([key, name, passportName, phone, groupId, statuses, paid, family], idx) => {
  const g = groups.find((x) => x.id === groupId)
  const proofs = {}
  const events = []
  PROOF_TYPES.forEach((type, i) => {
    const status = P[statuses[i]]
    const p = { status, ref: null, uploadedAt: null, checkedAt: null, verifier: null, hash: null, reason: null }
    if (status !== 'waiting') {
      p.ref = proofRef(type, g, name)
      // bukti yang masih dicek baru diunggah 1–3 hari lalu
      const day = g.completed ? '2026-08-0' + (i + 1) : status === 'checking' ? '2026-10-2' + (3 + (idx % 2)) : UPLOAD_DAY[type]
      p.uploadedAt = day + 'T' + String(9 + (idx % 8)).padStart(2, '0') + ':' + String(10 + i * 11)
      p.hash = fakeHash(key + type + 'up')
      events.push({ at: p.uploadedAt, type, status: 'uploaded', hash: p.hash, by: 'PPIU' })
    }
    if (status === 'verified' || status === 'rejected') {
      p.checkedAt = (g.completed ? '2026-08-1' + (i + 1) : CHECK_DAY[type]) + 'T' + String(13 + (idx % 5)).padStart(2, '0') + ':05'
      p.verifier = idx % 2 ? 'v03' : 'v07'
      p.hash = fakeHash(key + type + status)
      if (status === 'rejected') p.reason = REJECT_REASONS[0]
      events.push({ at: p.checkedAt, type, status, hash: p.hash, by: VERIFIERS[p.verifier], reason: p.reason })
    }
    proofs[type] = p
  })
  return {
    id: key,
    token: 'BYN-' + fakeHash(key).slice(0, 4).toUpperCase(),
    name, passportName, phone, groupId, paid, family, proofs, events,
  }
})
