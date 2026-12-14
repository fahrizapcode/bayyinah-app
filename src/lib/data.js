// Label dan aturan yang dipakai bersama oleh frontend dan backend.

// Tanggal hari ini menurut jam lokal perangkat (bukan UTC)
const now = new Date()
export const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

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
  verified: { id: 'Sudah ada grup dengan semua bukti terverifikasi, dan tidak ada bukti yang terlambat.', en: 'At least one group has every proof verified, and no proof is overdue.' },
  attention: { id: 'Ada bukti yang melewati batas waktu di salah satu grup.', en: 'At least one group has proof past its deadline.' },
  revoked: { id: 'Bukti terbukti palsu, atau grup gagal berangkat karena pemesanan tidak ada.', en: 'Proof was found to be fake, or a group failed to depart because nothing was booked.' },
  new: { id: 'Travel baru, belum ada grup dengan semua bukti terverifikasi.', en: 'New agency, no group has every proof verified yet.' },
}

// Alasan pencabutan lencana, sama dengan aturan publik lencana "Dicabut"
export const REVOKE_REASONS = {
  fake_proof: { id: 'Bukti terbukti palsu', en: 'Proof was found to be fake' },
  no_booking: { id: 'Grup gagal berangkat karena pemesanan tidak ada', en: 'A group failed to depart because nothing was booked' },
}

export const REJECT_REASONS = [
  { id: 'Nama di pemesanan tidak sama dengan paspor', en: 'Name on booking does not match passport' },
  { id: 'Kode booking tidak ditemukan di maskapai', en: 'Booking code not found at the airline' },
  { id: 'Tanggal tidak sesuai jadwal grup', en: 'Dates do not match the group schedule' },
  { id: 'QR kontrak tidak valid atau kedaluwarsa', en: 'Contract QR is invalid or expired' },
  { id: 'Jumlah kamar kurang dari jumlah jamaah', en: 'Fewer rooms than pilgrims' },
  { id: 'Dokumen tidak terbaca', en: 'Document is unreadable' },
]
