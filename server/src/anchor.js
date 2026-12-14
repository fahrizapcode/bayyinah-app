import { json, tx } from './db.js'
import { buildTree } from './merkle.js'
import { anchorRoot, chainEnabled, chainInfo, findBatchByRoot, pushBadge } from './chain.js'
import { BADGE_CODE, getPpiu, ppiuChainId } from './domain.js'

let running = false

// Jadwal penulisan otomatis, ditampilkan di konsol verifikator
export const autoAnchor = { everyMinutes: null, lastRunAt: null, nextRunAt: null }

export function startAutoAnchor(db, minutes, log = console) {
  const ms = minutes * 60_000
  const run = async () => {
    autoAnchor.lastRunAt = new Date().toISOString()
    autoAnchor.nextRunAt = new Date(Date.now() + ms).toISOString()
    await anchorPending(db, log).catch((err) => log.error?.('[anchor]', err))
  }
  autoAnchor.everyMinutes = minutes
  const first = run()
  setInterval(run, ms)
  return first
}

// Mengumpulkan semua catatan yang belum ditulis menjadi satu Merkle root,
// lalu menulisnya ke kontrak BayyinahRegistry (atau menandainya "local" tanpa chain).
export async function anchorPending(db, log = console) {
  if (running) return { skipped: 'already running' }
  running = true
  try {
    // Chain dikonfigurasi tapi node tidak menjawab: catatan tetap menunggu, tidak dibuat batch gagal
    if (chainEnabled()) {
      const info = await chainInfo()
      if (info.mode !== 'onchain') {
        log.warn?.(`[anchor] skipped: chain unreachable (${info.error}), records stay pending`)
        return { skipped: 'chain unreachable', error: info.error, batch: null, badges: 0 }
      }
    }
    const result = { batch: null, badges: 0 }
    await recoverInterrupted(db, log)
    const pending = db.prepare('SELECT hash FROM records WHERE batch_id IS NULL ORDER BY created_at, rowid').all()
    if (pending.length) result.batch = await anchorRecords(db, pending.map((r) => r.hash), log)
    if (chainEnabled()) result.badges = await pushPendingBadges(db, log)
    return result
  } finally {
    running = false
  }
}

// Batch berstatus 'pending' di luar anchorPending yang sedang berjalan berarti proses
// sebelumnya berhenti di tengah jalan (misalnya server restart). Kalau root-nya ternyata
// sudah sampai ke kontrak, tandai anchored; kalau belum, lepaskan catatannya supaya
// ikut batch berikutnya, alih-alih tertahan selamanya.
async function recoverInterrupted(db, log) {
  const stuck = db.prepare("SELECT id, root FROM batches WHERE status = 'pending'").all()
  for (const b of stuck) {
    const found = chainEnabled() ? await findBatchByRoot(b.root) : null
    if (found?.chainBatchId) {
      db.prepare("UPDATE batches SET status = 'anchored', chain_id = ?, chain_batch_id = ?, anchored_at = ? WHERE id = ?")
        .run(found.chainId, found.chainBatchId, new Date().toISOString(), b.id)
      log.info?.(`[anchor] batch #${b.id}: recovered, already on chain as #${found.chainBatchId}`)
      continue
    }
    tx(db, () => {
      db.prepare("UPDATE batches SET status = 'failed', error = 'interrupted before anchoring' WHERE id = ?").run(b.id)
      db.prepare('UPDATE records SET batch_id = NULL, leaf_index = NULL WHERE batch_id = ?').run(b.id)
    })
    log.info?.(`[anchor] batch #${b.id}: interrupted before anchoring, records released to the next batch`)
  }
}

async function anchorRecords(db, hashes, log) {
  const tree = buildTree(hashes)
  const createdAt = new Date().toISOString()
  const batchId = tx(db, () => {
    const id = Number(db.prepare("INSERT INTO batches (root, record_count, status, created_at) VALUES (?, ?, 'pending', ?)").run(tree.root, hashes.length, createdAt).lastInsertRowid)
    const set = db.prepare('UPDATE records SET batch_id = ?, leaf_index = ? WHERE hash = ?')
    hashes.forEach((h, i) => set.run(id, i, h))
    return id
  })

  if (!chainEnabled()) {
    db.prepare("UPDATE batches SET status = 'local', anchored_at = ? WHERE id = ?").run(createdAt, batchId)
    log.info?.(`[anchor] batch #${batchId}: ${hashes.length} records, root ${tree.root} (local mode, not sent on-chain)`)
    return { id: batchId, root: tree.root, count: hashes.length, status: 'local' }
  }

  try {
    const r = await anchorRoot(tree.root, hashes.length)
    db.prepare("UPDATE batches SET status = 'anchored', chain_id = ?, chain_batch_id = ?, tx_hash = ?, block_number = ?, anchored_at = ? WHERE id = ?")
      .run(r.chainId, r.chainBatchId, r.txHash, r.blockNumber, new Date().toISOString(), batchId)
    log.info?.(`[anchor] batch #${batchId}: ${hashes.length} records anchored on chain ${r.chainId}, tx ${r.txHash}`)
    return { id: batchId, root: tree.root, count: hashes.length, status: 'anchored', ...r }
  } catch (err) {
    // Lepaskan catatan supaya ikut batch berikutnya
    tx(db, () => {
      db.prepare("UPDATE batches SET status = 'failed', error = ? WHERE id = ?").run(String(err.shortMessage || err.message), batchId)
      db.prepare('UPDATE records SET batch_id = NULL, leaf_index = NULL WHERE batch_id = ?').run(batchId)
    })
    log.error?.(`[anchor] batch #${batchId} failed: ${err.shortMessage || err.message}`)
    return { id: batchId, status: 'failed', error: String(err.shortMessage || err.message) }
  }
}

async function pushPendingBadges(db, log) {
  const rows = db.prepare("SELECT * FROM badge_events WHERE chain_status = 'pending' ORDER BY at, id").all()
  let done = 0
  for (const ev of rows) {
    const ppiu = getPpiu(db, ev.ppiu_id)
    try {
      const { txHash } = await pushBadge(ppiuChainId(ppiu.license), BADGE_CODE[ev.badge], json.parse(ev.note_json).en)
      db.prepare("UPDATE badge_events SET chain_status = 'sent', tx_hash = ? WHERE id = ?").run(txHash, ev.id)
      done++
    } catch (err) {
      log.error?.(`[anchor] badge ${ppiu.id} failed: ${err.shortMessage || err.message}`)
      break
    }
  }
  return done
}
