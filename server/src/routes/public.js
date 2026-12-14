import { Router } from 'express'
import { z } from 'zod'
import { json } from '../db.js'
import { buildTree, verifyProof } from '../merkle.js'
import { chainEnabled, chainInfo, explorerTx, readBadge, verifyOnChain } from '../chain.js'
import { BADGE_BY_CODE, activeGroupsOf, compareChainBadge, getPpiu, membersOf, ppiuChainId, ppiuFromRow } from '../domain.js'
import { HttpError, registerPpiu } from '../services.js'
import { finishLogin, requestOtp, startLogin, verifyOtp } from '../auth.js'
import { body, h } from './util.js'

export default function publicRoutes(db) {
  const r = Router()

  r.get('/health', h(async () => ({ ok: true, chain: await chainInfo() })))

  /* --- Travel (publik) --- */
  r.get('/ppius', h((req) => {
    const rows = db.prepare("SELECT * FROM ppius WHERE status = 'active' ORDER BY name").all().map((row) => ppiuFromRow(db, row))
    const q = String(req.query.q || '').toLowerCase()
    return rows.filter((p) => !q || `${p.name} ${p.license} ${p.city}`.toLowerCase().includes(q))
  }))

  // Cek lencana ke kontrak: dibaca langsung dari chain setiap kali halaman lencana dibuka
  r.get('/ppius/:id/chain-badge', h(async (req) => {
    const ppiu = getPpiu(db, req.params.id)
    if (!ppiu || ppiu.status !== 'active') throw new HttpError(404, 'Agency not found')
    const key = ppiuChainId(ppiu.license)
    if (!chainEnabled()) return { state: 'local', app: ppiu.badge, key }
    const pending = db.prepare("SELECT COUNT(*) AS n FROM badge_events WHERE ppiu_id = ? AND chain_status = 'pending'").get(ppiu.id).n
    try {
      const chain = await readBadge(key)
      return {
        state: compareChainBadge(ppiu.badge, chain.code, pending), app: ppiu.badge,
        onchain: BADGE_BY_CODE[chain.code] || null, onchainCode: chain.code, network: chain.network, contractUrl: chain.contractUrl, key,
      }
    } catch {
      return { state: 'unavailable', app: ppiu.badge, key }
    }
  }))

  r.get('/ppius/:id', h((req) => {
    const ppiu = getPpiu(db, req.params.id)
    if (!ppiu || ppiu.status !== 'active') throw new HttpError(404, 'Agency not found')
    // Ringkasan grup tanpa data pribadi jamaah
    const groups = activeGroupsOf(db, ppiu.id).map((g) => ({
      ...g,
      members: membersOf(db, g.id).map((m) => ({ proofs: Object.fromEntries(Object.entries(m.proofs).map(([t, p]) => [t, { status: p.status }])) })),
    }))
    const history = db.prepare(`SELECT be.*, b.tx_hash AS batch_tx, b.chain_id FROM badge_events be
      LEFT JOIN records r ON r.hash = be.record_hash LEFT JOIN batches b ON b.id = r.batch_id
      WHERE be.ppiu_id = ? ORDER BY be.at DESC, be.id DESC`).all(ppiu.id).map((e) => ({
      at: e.at, badge: e.badge, note: json.parse(e.note_json), hash: e.record_hash,
      txUrl: explorerTx(e.chain_id, e.tx_hash || e.batch_tx),
    }))
    return { ppiu, groups, history }
  }))

  r.post('/ppius/register', h((req, res) => {
    const input = body(req, z.object({
      name: z.string().min(3), license: z.string().regex(/^\d{8,14}$/, 'License number must be 8–14 digits'), city: z.string().min(2),
      picName: z.string().min(2), email: z.string().email(), phone: z.string().min(9),
      password: z.string().min(8, 'Password must be at least 8 characters'),
      since: z.coerce.number().int().min(1950).max(new Date().getFullYear()).optional(),
    }))
    res.status(201)
    return registerPpiu(db, input)
  }))

  /* --- Cek keaslian catatan --- */
  r.get('/records/:hash', h(async (req) => {
    const rec = db.prepare('SELECT * FROM records WHERE hash = ?').get(req.params.hash)
    if (!rec) throw new HttpError(404, 'Record not found')
    const base = { hash: rec.hash, kind: rec.kind, createdAt: rec.created_at, payload: json.parse(rec.payload_json) }
    if (!rec.batch_id) return { ...base, status: 'pending' }
    const batch = db.prepare('SELECT * FROM batches WHERE id = ?').get(rec.batch_id)
    const hashes = db.prepare('SELECT hash FROM records WHERE batch_id = ? ORDER BY leaf_index').all(rec.batch_id).map((x) => x.hash)
    const proof = buildTree(hashes).proof(rec.leaf_index)
    // Cocokkan bukti Merkle ke root batch, dan bila sudah di chain, langsung ke kontrak
    let onChain = null
    if (batch.status === 'anchored' && chainEnabled()) onChain = await verifyOnChain(batch.chain_batch_id, rec.hash, proof).catch(() => null)
    return {
      ...base,
      status: batch.status,
      matchesRoot: verifyProof(batch.root, rec.hash, proof),
      onChain,
      batch: { id: batch.id, root: batch.root, count: batch.record_count, chainId: batch.chain_id, chainBatchId: batch.chain_batch_id, txHash: batch.tx_hash, anchoredAt: batch.anchored_at },
      leafIndex: rec.leaf_index,
      proof,
      txUrl: explorerTx(batch.chain_id, batch.tx_hash),
      chain: await chainInfo(),
    }
  }))

  /* --- Masuk PPIU / verifikator --- */
  r.post('/auth/login', h((req) => {
    const { email, password } = body(req, z.object({ email: z.string().email(), password: z.string().min(1) }))
    return startLogin(db, email, password)
  }))
  r.post('/auth/2fa', h((req) => {
    const { challenge, code } = body(req, z.object({ challenge: z.string(), code: z.string().min(6) }))
    return finishLogin(db, challenge, code)
  }))

  /* --- Masuk jamaah --- */
  r.post('/pilgrim/otp', h((req) => requestOtp(db, body(req, z.object({ code: z.string().min(3) })).code)))
  r.post('/pilgrim/session', h((req) => {
    const { code, otp } = body(req, z.object({ code: z.string().min(3), otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code') }))
    return verifyOtp(db, code, otp)
  }))

  return r
}
