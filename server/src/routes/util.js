import fs from 'node:fs'
import path from 'node:path'
import { config } from '../config.js'
import { HttpError } from '../services.js'

// Membungkus handler: nilai kembalian dikirim sebagai JSON, error diteruskan ke middleware error
export const h = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res))
    .then((out) => {
      if (!res.headersSent) res.json(out ?? { ok: true })
    })
    .catch(next)

export function body(req, schema) {
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) throw new HttpError(400, parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '))
  return parsed.data
}

const MIME = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

// Mengirim file unggahan ke staf yang berhak, setelah memastikan path-nya memang di dalam folder unggahan.
// Setiap akses dicatat (siapa, kapan, file milik jamaah siapa).
export function sendStoredFile(db, req, res, { filePath, fileName, pilgrimId, kind, ref }) {
  const root = path.resolve(config.uploadDir)
  const full = filePath && path.resolve(filePath)
  if (!full || !full.startsWith(root + path.sep) || !fs.existsSync(full)) throw new HttpError(404, 'File not found')
  db.prepare('INSERT INTO file_access (at, user_id, user_label, role, pilgrim_id, kind, ref) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(new Date().toISOString(), req.user.sub ?? null, req.user.name || String(req.user.sub), req.user.role, pilgrimId, kind, String(ref))
  res.set({
    'content-type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
    'content-disposition': `inline; filename="${encodeURIComponent(fileName || path.basename(full))}"`,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store',
  })
  // Selesai setelah file benar-benar terkirim, supaya h() tidak menambahkan respons JSON
  return new Promise((resolve, reject) => res.sendFile(full, (err) => (err ? reject(err) : resolve())))
}
