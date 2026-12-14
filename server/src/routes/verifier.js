import { Router } from 'express'
import { z } from 'zod'
import { json } from '../db.js'
import { requireRole } from '../auth.js'
import { anchorPending, autoAnchor } from '../anchor.js'
import { chainInfo, explorerTx } from '../chain.js'
import { getGroup, getPpiu, pilgrimFromRow } from '../domain.js'
import { HttpError, listRegistrations, listReports, resolveReport, revokeBadge, reviewProof, reviewRegistration } from '../services.js'
import { body, h, sendStoredFile } from './util.js'

export default function verifierRoutes(db) {
  const r = Router()
  r.use(requireRole('verifier'))

  r.get('/queue', h(() => {
    const rows = db.prepare(`SELECT p.pilgrim_id, p.type FROM proofs p WHERE p.status = 'checking' ORDER BY p.uploaded_at`).all()
    return rows.map(({ pilgrim_id, type }) => {
      const pilgrim = pilgrimFromRow(db, db.prepare('SELECT * FROM pilgrims WHERE id = ?').get(pilgrim_id), { fullPhone: true })
      const group = getGroup(db, pilgrim.groupId)
      return { pilgrim, type, group, ppiu: getPpiu(db, group.ppiuId), proof: pilgrim.proofs[type] }
    })
  }))

  r.post('/review', h((req) => {
    const input = body(req, z.object({
      pilgrimId: z.string(), type: z.enum(['ticket', 'makkah', 'madinah', 'visa']), ok: z.boolean(), reasonIndex: z.number().int().min(0).optional(),
    }))
    return reviewProof(db, { displayName: req.user.name }, input)
  }))

  r.get('/audit', h(() =>
    db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 100').all().map((a) => ({
      at: a.at, pilgrimId: a.pilgrim_id, pilgrimName: a.pilgrim_name, proofType: a.proof_type, status: a.status,
      reason: json.parse(a.reason_json), by: a.by_label, hash: a.record_hash,
    }))
  ))

  /* --- File bukti & setoran (setiap pembukaan dicatat) --- */
  r.get('/proofs/:pilgrimId/:type/file', h((req, res) => {
    const p = db.prepare('SELECT * FROM proofs WHERE pilgrim_id = ? AND type = ?').get(req.params.pilgrimId, req.params.type)
    if (!p?.file_path) throw new HttpError(404, 'This proof has no file')
    return sendStoredFile(db, req, res, { filePath: p.file_path, fileName: p.file_name, pilgrimId: p.pilgrim_id, kind: 'proof', ref: p.type })
  }))

  r.get('/deposits/:id/file', h((req, res) => {
    const d = db.prepare('SELECT * FROM deposits WHERE id = ?').get(req.params.id)
    if (!d) throw new HttpError(404, 'Deposit not found')
    return sendStoredFile(db, req, res, { filePath: d.file_path, fileName: d.file_name, pilgrimId: d.pilgrim_id, kind: 'deposit', ref: d.id })
  }))

  r.get('/file-access', h(() =>
    db.prepare('SELECT * FROM file_access ORDER BY id DESC LIMIT 100').all().map((a) => ({
      at: a.at, by: a.user_label, role: a.role, pilgrimId: a.pilgrim_id, kind: a.kind, ref: a.ref,
    }))
  ))

  /* --- Laporan dari jamaah --- */
  r.get('/reports', h(() => listReports(db)))
  r.post('/reports/:id', h((req) => {
    const input = body(req, z.object({ status: z.enum(['resolved', 'dismissed']), note: z.string().max(300).optional() }))
    return resolveReport(db, { displayName: req.user.name }, Number(req.params.id), input)
  }))

  /* --- Pendaftaran travel --- */
  r.get('/registrations', h(() => listRegistrations(db)))
  r.post('/registrations/:id', h((req) => {
    const { approve } = body(req, z.object({ approve: z.boolean() }))
    return reviewRegistration(db, req.params.id, approve)
  }))

  /* --- Zona berbahaya: cabut lencana --- */
  r.post('/ppius/:id/revoke', h((req) => {
    const input = body(req, z.object({ reason: z.enum(['fake_proof', 'no_booking']), detail: z.string().max(300).optional() }))
    return revokeBadge(db, { displayName: req.user.name }, req.params.id, input)
  }))

  /* --- Batch on-chain --- */
  r.get('/batches', h(async () => ({
    chain: await chainInfo(),
    pending: db.prepare('SELECT COUNT(*) AS n FROM records WHERE batch_id IS NULL').get().n,
    auto: { ...autoAnchor },
    batches: db.prepare('SELECT * FROM batches ORDER BY id DESC LIMIT 20').all().map((b) => ({
      id: b.id, root: b.root, count: b.record_count, status: b.status, chainId: b.chain_id, chainBatchId: b.chain_batch_id,
      txHash: b.tx_hash, txUrl: explorerTx(b.chain_id, b.tx_hash), error: b.error, createdAt: b.created_at, anchoredAt: b.anchored_at,
    })),
  })))

  // Isi batch berikutnya: catatan yang belum masuk batch (persis yang akan jadi daun Merkle)
  // dan perubahan lencana yang belum dikirim lewat setBadge
  r.get('/batches/pending', h(() => {
    const badgeOwner = db.prepare('SELECT p.name FROM badge_events e JOIN ppius p ON p.id = e.ppiu_id WHERE e.record_hash = ?')
    const records = db.prepare('SELECT hash, kind, payload_json, created_at FROM records WHERE batch_id IS NULL ORDER BY created_at, rowid').all()
      .map((r) => ({
        hash: r.hash, kind: r.kind, createdAt: r.created_at, payload: json.parse(r.payload_json),
        ppiuName: r.kind === 'badge' ? badgeOwner.get(r.hash)?.name ?? null : undefined,
      }))
    const badges = db.prepare("SELECT e.at, e.badge, p.name FROM badge_events e JOIN ppius p ON p.id = e.ppiu_id WHERE e.chain_status = 'pending' ORDER BY e.at, e.id").all()
      .map((b) => ({ at: b.at, badge: b.badge, ppiuName: b.name }))
    return { records, badges }
  }))

  r.post('/batches/anchor', h(() => anchorPending(db)))

  return r
}
