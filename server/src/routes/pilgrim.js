import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../auth.js'
import { getGroup, getPpiu, pilgrimFromRow } from '../domain.js'
import { addFamily, addReport, HttpError } from '../services.js'
import { body, h } from './util.js'

export function statusPayload(db, pilgrimId) {
  const row = db.prepare('SELECT * FROM pilgrims WHERE id = ?').get(pilgrimId)
  if (!row) throw new HttpError(404, 'Pilgrim not found')
  const pilgrim = pilgrimFromRow(db, row)
  const group = getGroup(db, pilgrim.groupId)
  return { pilgrim, group, ppiu: getPpiu(db, group.ppiuId) }
}

export default function pilgrimRoutes(db) {
  const r = Router()
  r.use(requireRole('pilgrim'))

  r.get('/me', h((req) => statusPayload(db, req.user.sub)))

  r.post('/me/family', h((req, res) => {
    const input = body(req, z.object({
      name: z.string().min(2), phone: z.string().regex(/^[0-9+\s-]{9,16}$/, 'Enter a valid WhatsApp number'),
      relation: z.object({ id: z.string(), en: z.string() }),
    }))
    addFamily(db, req.user.sub, { ...input, phone: input.phone.replace(/[\s-]/g, '') })
    res.status(201)
    return statusPayload(db, req.user.sub)
  }))

  r.post('/me/reports', h((req, res) => {
    addReport(db, req.user.sub, body(req, z.object({ part: z.string(), text: z.string().min(5) })))
    res.status(201)
    return { ok: true }
  }))

  return r
}
