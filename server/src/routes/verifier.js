import { Router } from 'express'
import { z } from 'zod'
import { json } from '../db.js'
import { requireRole } from '../auth.js'
import { anchorPending } from '../anchor.js'
import { chainInfo, explorerTx } from '../chain.js'
import { getGroup, getPpiu, pilgrimFromRow } from '../domain.js'
import { listRegistrations, reviewProof, reviewRegistration } from '../services.js'
import { body, h } from './util.js'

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

  /* --- Pendaftaran travel --- */
  r.get('/registrations', h(() => listRegistrations(db)))
  r.post('/registrations/:id', h((req) => {
    const { approve } = body(req, z.object({ approve: z.boolean() }))
    return reviewRegistration(db, req.params.id, approve)
  }))

  /* --- Batch on-chain --- */
  r.get('/batches', h(async () => ({
    chain: await chainInfo(),
    pending: db.prepare('SELECT COUNT(*) AS n FROM records WHERE batch_id IS NULL').get().n,
    batches: db.prepare('SELECT * FROM batches ORDER BY id DESC LIMIT 20').all().map((b) => ({
      id: b.id, root: b.root, count: b.record_count, status: b.status, chainId: b.chain_id, chainBatchId: b.chain_batch_id,
      txHash: b.tx_hash, txUrl: explorerTx(b.chain_id, b.tx_hash), error: b.error, createdAt: b.created_at, anchoredAt: b.anchored_at,
    })),
  })))

  r.post('/batches/anchor', h(() => anchorPending(db)))

  return r
}
