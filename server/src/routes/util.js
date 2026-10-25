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
