import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { config, today } from '../config.js'
import { requireRole } from '../auth.js'
import { getGroup, getPpiu, groupFromRow, membersOf, recomputeBadge } from '../domain.js'
import { addDeposit, createGroup, HttpError, sendStatusLink, uploadProof } from '../services.js'
import { sha256Hex } from '../records.js'
import { statusPayload } from './pilgrim.js'
import { body, h } from './util.js'

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

export default function ppiuRoutes(db) {
  const r = Router()
  r.use(requireRole('ppiu'))

  fs.mkdirSync(config.uploadDir, { recursive: true })
  const upload = multer({
    storage: multer.diskStorage({
      destination: config.uploadDir,
      filename: (_req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
    }),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => cb(ALLOWED.includes(file.mimetype) ? null : new HttpError(400, 'Upload a PDF or an image (JPG, PNG, WEBP)'), ALLOWED.includes(file.mimetype)),
  })

  const ownGroup = (req) => {
    const g = getGroup(db, req.params.id)
    if (!g || g.ppiuId !== req.user.ppiuId) throw new HttpError(404, 'Group not found')
    return g
  }

  r.get('/overview', h((req) => {
    recomputeBadge(db, req.user.ppiuId)
    // Grup aktif dulu (urut keberangkatan), lalu grup yang sudah pulang
    const groups = db.prepare('SELECT * FROM groups WHERE ppiu_id = ? ORDER BY return_date < ?, depart').all(req.user.ppiuId, today()).map(groupFromRow)
    return { ppiu: getPpiu(db, req.user.ppiuId), groups: groups.map((g) => ({ ...g, members: membersOf(db, g.id, { fullPhone: true }) })) }
  }))

  r.get('/groups/:id', h((req) => {
    const group = ownGroup(req)
    return { group, members: membersOf(db, group.id, { fullPhone: true }) }
  }))

  r.post('/groups', h((req, res) => {
    const input = body(req, z.object({
      name: z.string().min(3), depart: z.string().date(), return: z.string().date(), airline: z.string().min(2), flight: z.string().optional(),
      hotelMakkah: z.string().min(2), hotelMadinah: z.string().min(2),
      price: z.number().int().min(0).max(1_000_000_000).default(0),
      nights: z.object({ makkah: z.number().int().min(1).max(30), madinah: z.number().int().min(1).max(30) }).default({ makkah: 5, madinah: 3 }),
      thresholds: z.object({ ticket: z.number().int().min(10).max(180), hotel: z.number().int().min(10).max(180) }),
      members: z.array(z.object({ name: z.string().min(2), phone: z.string().min(9) })).min(1, 'Add at least one pilgrim'),
    })
      .refine((v) => v.depart >= today(), { message: 'The departure date cannot be in the past', path: ['depart'] })
      .refine((v) => v.return > v.depart, { message: 'Return date must be after departure', path: ['return'] }))
    res.status(201)
    return createGroup(db, req.user.ppiuId, input)
  }))

  // multipart/form-data: type, pilgrimIds (JSON array), ref (teks atau JSON), file (opsional)
  r.post('/groups/:id/proofs', upload.single('file'), h((req) => {
    const group = ownGroup(req)
    const input = z.object({
      type: z.enum(['ticket', 'makkah', 'madinah', 'visa']),
      pilgrimIds: z.array(z.string()).min(1, 'Choose at least one pilgrim'),
      ref: z.union([z.string().min(3), z.object({ id: z.string(), en: z.string() })]),
    }).safeParse({ type: req.body.type, pilgrimIds: parseJson(req.body.pilgrimIds), ref: parseJson(req.body.ref) })
    if (!input.success) throw new HttpError(400, input.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
    if ((input.data.type === 'makkah' || input.data.type === 'madinah') && !req.file) throw new HttpError(400, 'Attach the hotel contract from Nusuk Masar')

    const file = req.file && { path: req.file.path, originalName: req.file.originalname, sha256: sha256Hex(fs.readFileSync(req.file.path)) }
    return uploadProof(db, req.user.ppiuId, group.id, { ...input.data, file })
  }))

  // multipart/form-data: amount (rupiah), paidOn (YYYY-MM-DD), file (bukti transfer/kuitansi, wajib)
  r.post('/pilgrims/:id/deposits', upload.single('file'), h((req, res) => {
    const input = z.object({
      amount: z.coerce.number().int().min(1, 'Enter the deposit amount').max(1_000_000_000),
      paidOn: z.string().date().refine((d) => d <= today(), 'The deposit date cannot be in the future'),
    }).safeParse(req.body)
    if (!req.file) throw new HttpError(400, 'Attach the transfer receipt into the escrow account')
    try {
      if (!input.success) throw new HttpError(400, input.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
      const file = { path: req.file.path, originalName: req.file.originalname, sha256: sha256Hex(fs.readFileSync(req.file.path)) }
      const out = addDeposit(db, req.user.ppiuId, req.params.id, { ...input.data, file })
      res.status(201)
      return out
    } catch (err) {
      // Setoran tidak tercatat: jangan tinggalkan file yatim di server
      fs.rmSync(req.file.path, { force: true })
      throw err
    }
  }))

  r.post('/pilgrims/:id/send-link', h((req) => sendStatusLink(db, req.user.ppiuId, req.params.id)))

  // Lihat halaman status persis seperti yang dilihat jamaah
  r.get('/pilgrims/:id', h((req) => {
    const out = statusPayload(db, req.params.id)
    if (out.ppiu.id !== req.user.ppiuId) throw new HttpError(404, 'Pilgrim not found')
    return out
  }))

  return r
}

function parseJson(v) {
  if (typeof v !== 'string') return v
  try {
    return JSON.parse(v)
  } catch {
    return v
  }
}
