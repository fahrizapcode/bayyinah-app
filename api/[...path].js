// Sementara backend (folder server/) belum di-deploy, semua panggilan /api di Vercel dijawab di sini
// dengan error JSON yang jelas, alih-alih index.html. Hapus file ini begitu /api diarahkan ke backend.
export default function handler(req, res) {
  res.status(503).json({ error: 'Server Bayyinah belum online. Saat ini baru tampilan (frontend) yang tersedia.' })
}
