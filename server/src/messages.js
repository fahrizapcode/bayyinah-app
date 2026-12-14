// Versi bahasa Indonesia untuk pesan error API. Server tetap mengirim pesan Inggris di `error`
// (dipakai tes dan klien lama); `errorId` berisi terjemahannya, dipilih frontend sesuai bahasa aktif.

const EXACT = {
  'Attach the hotel contract from Nusuk Masar': 'Lampirkan kontrak hotel dari Nusuk Masar',
  'Attach the transfer receipt into the escrow account': 'Lampirkan bukti transfer ke rekening penampungan',
  'Password must be at least 8 characters': 'Kata sandi minimal 8 karakter',
  'Unknown rejection reason': 'Alasan penolakan tidak dikenal',
  'Upload a PDF or an image (JPG, PNG, WEBP)': 'Unggah file PDF atau gambar (JPG, PNG, WEBP)',
  'Email or password is incorrect': 'Email atau kata sandi salah',
  'Invalid sign-in step': 'Langkah masuk tidak valid. Ulangi dari awal.',
  'Please sign in first': 'Silakan masuk terlebih dahulu',
  'The 2FA code is wrong or expired': 'Kode 2FA salah atau sudah kedaluwarsa',
  'The code has expired. Request a new one.': 'Kode sudah kedaluwarsa. Minta kode baru.',
  'The code is wrong': 'Kode salah',
  'Your session has expired. Please sign in again.': 'Sesi Anda sudah berakhir. Silakan masuk lagi.',
  'This agency account is not active': 'Akun travel ini tidak aktif',
  'You do not have access to this page': 'Anda tidak punya akses ke halaman ini',
  'Your registration is still being reviewed. You can sign in once it is approved.': 'Pendaftaran Anda masih ditinjau. Anda bisa masuk setelah disetujui.',
  'Agency not found': 'Travel tidak ditemukan',
  'Code not found': 'Kode tidak ditemukan',
  'Deposit not found': 'Setoran tidak ditemukan',
  'File not found': 'File tidak ditemukan',
  'Group not found': 'Grup tidak ditemukan',
  'Pilgrim not found': 'Jamaah tidak ditemukan',
  'Proof not found': 'Bukti tidak ditemukan',
  'Record not found': 'Catatan tidak ditemukan',
  'Report not found': 'Laporan tidak ditemukan',
  'This proof has no file': 'Bukti ini tidak punya file',
  'This email is already registered': 'Email ini sudah terdaftar',
  'This group has already completed its trip': 'Grup ini sudah selesai berangkat',
  'This license number is already registered': 'Nomor izin ini sudah terdaftar',
  'This proof is not waiting for review': 'Bukti ini tidak sedang menunggu pengecekan',
  'This registration has already been reviewed': 'Pendaftaran ini sudah ditinjau',
  'This report has already been handled': 'Laporan ini sudah ditangani',
  'This agency badge is already revoked': 'Lencana travel ini sudah dicabut',
  'Too many attempts. Request a new code.': 'Terlalu banyak percobaan. Minta kode baru.',
  'Not found': 'Tidak ditemukan',
  'Something went wrong on our side. Please try again.': 'Terjadi kesalahan di server kami. Silakan coba lagi.',
  'File too large': 'File terlalu besar (maksimal 10 MB)',
  // Pesan validasi khusus
  'Return date must be after departure': 'Tanggal pulang harus setelah tanggal berangkat',
  'The departure date cannot be in the past': 'Tanggal berangkat tidak boleh sebelum hari ini',
  'Enter a valid WhatsApp number': 'Masukkan nomor WhatsApp yang valid',
  'Add at least one pilgrim': 'Tambahkan minimal satu jamaah',
  'Choose at least one pilgrim': 'Pilih minimal satu jamaah',
  'The deposit date cannot be in the future': 'Tanggal setoran tidak boleh di masa depan',
  'Enter the 6-digit code': 'Masukkan kode 6 angka',
  'Enter the deposit amount': 'Masukkan jumlah setoran',
  'License number must be 8–14 digits': 'Nomor izin harus 8–14 angka',
  // Pesan bawaan zod
  Required: 'wajib diisi',
  'Invalid email': 'tidak valid',
  'Invalid date': 'tidak valid',
  'Invalid input': 'isian tidak valid',
  'Invalid url': 'tidak valid',
}

const PATTERNS = [
  [/^Total deposits would exceed the package price \((.+)\)\. Already recorded: (.+)$/,
    (m) => `Total setoran akan melebihi harga paket (${m[1]}). Sudah tercatat: ${m[2]}`],
  [/^Pilgrims not in this group: (.+)$/, (m) => `Jamaah ini tidak ada di grup: ${m[1]}`],
  [/^This proof is already verified and can no longer be replaced: (.+)$/,
    (m) => `Bukti ini sudah terverifikasi dan tidak bisa diganti lagi: ${m[1]}`],
  [/^String must contain at least (\d+) character\(s\)$/, (m) => `minimal ${m[1]} karakter`],
  [/^String must contain at most (\d+) character\(s\)$/, (m) => `maksimal ${m[1]} karakter`],
  [/^Number must be greater than or equal to (\S+)$/, (m) => `minimal ${m[1]}`],
  [/^Number must be less than or equal to (\S+)$/, (m) => `maksimal ${m[1]}`],
  [/^Array must contain at least (\d+) element\(s\)$/, (m) => `minimal ${m[1]} butir`],
  [/^Expected (\w+), received (\w+)$/, () => 'format isian salah'],
]

// Nama kolom dari skema validasi, untuk pesan seperti "phone: Required"
const FIELDS = {
  name: 'Nama', license: 'Nomor izin', city: 'Kota', picName: 'Nama penanggung jawab', email: 'Email', phone: 'Nomor HP',
  password: 'Kata sandi', since: 'Tahun berdiri', depart: 'Tanggal berangkat', return: 'Tanggal pulang', airline: 'Maskapai',
  flight: 'Penerbangan', hotelMakkah: 'Hotel Makkah', hotelMadinah: 'Hotel Madinah', price: 'Harga paket', members: 'Jamaah',
  pilgrimIds: 'Jamaah', amount: 'Jumlah setoran', paidOn: 'Tanggal setoran', code: 'Kode', otp: 'Kode OTP', ref: 'Data bukti',
  type: 'Jenis bukti', relation: 'Hubungan', text: 'Isi laporan', part: 'Bagian', challenge: 'Langkah masuk', body: 'Isian',
}

function translateOne(msg) {
  if (EXACT[msg]) return EXACT[msg]
  for (const [re, fn] of PATTERNS) {
    const m = msg.match(re)
    if (m) return fn(m)
  }
  return null
}

// Pesan validasi berbentuk "path: pesan; path: pesan"
function translateValidation(msg) {
  const parts = msg.split('; ').map((part) => {
    const i = part.indexOf(': ')
    if (i < 0) return null
    const field = part.slice(0, i)
    const text = translateOne(part.slice(i + 2))
    if (!text) return null
    const key = field.split('.').find((k) => FIELDS[k]) // mis. "members.0.phone" → Nomor HP
    const label = FIELDS[field.split('.').pop()] || FIELDS[key] || field
    return /^[a-z]/.test(text) ? `${label} ${text}` : text
  })
  return parts.every(Boolean) ? parts.join('; ') : null
}

export function toIndonesian(message) {
  if (!message) return message
  return translateOne(message) ?? translateValidation(message) ?? message
}
