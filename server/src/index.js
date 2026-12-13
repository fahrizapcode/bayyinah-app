import { createApp } from './app.js'
import { config } from './config.js'
import { anchorPending } from './anchor.js'
import { formatEther } from 'ethers'
import { anchorerStatus, chainInfo, privyConfigProblem } from './chain.js'
import { checkDeadlines, createStaffUser } from './services.js'

const { app, db } = createApp()

// Hosting tanpa akses shell (mis. Railway tanpa kunci SSH): akun verifikator pertama bisa dibuat
// dari env SEED_VERIFIER_EMAIL / SEED_VERIFIER_PASSWORD / SEED_VERIFIER_NAME. Dilewati bila emailnya sudah ada.
const seedEmail = process.env.SEED_VERIFIER_EMAIL?.trim().toLowerCase()
if (seedEmail && process.env.SEED_VERIFIER_PASSWORD && !db.prepare('SELECT 1 FROM users WHERE email = ?').get(seedEmail)) {
  try {
    createStaffUser(db, { role: 'verifier', email: seedEmail, password: process.env.SEED_VERIFIER_PASSWORD, displayName: process.env.SEED_VERIFIER_NAME || 'Tim Verifikasi' })
    console.info(`Verifier account created from SEED_VERIFIER_EMAIL: ${seedEmail}`)
  } catch (err) {
    console.error('[seed verifier]', err.message)
  }
}

app.listen(config.port, async () => {
  const chain = await chainInfo()
  console.info(`Bayyinah API on http://localhost:${config.port}`)
  const privyProblem = privyConfigProblem()
  if (privyProblem) console.warn(`Chain: ${privyProblem}`)
  if (chain.mode === 'onchain') {
    console.info(`Chain: ${chain.network} (chainId ${chain.chainId}, registry ${chain.registry})`)
    const a = await anchorerStatus().catch(() => null)
    if (a) {
      console.info(`Anchorer: ${a.address} via ${a.signer === 'privy' ? 'Privy server wallet' : 'ANCHOR_PRIVATE_KEY'}, balance ${formatEther(a.balance)} ETH`)
      if (a.balance === 0n) console.warn('Anchorer has no ETH for gas: fund it before batches can be written')
      if (a.canAnchor === false) console.warn('Anchorer does not have ANCHOR_ROLE on this registry: redeploy with ANCHOR_ADDRESS set to it, or grant the role')
    }
  } else if (chain.mode === 'unreachable' && String(chain.error).startsWith('PRIVY_')) {
    console.warn(`Chain: Privy did not accept the request (${chain.error}). Check PRIVY_APP_ID, PRIVY_APP_SECRET, and PRIVY_WALLET_ID. Records wait until it works.`)
  } else if (chain.mode === 'unreachable') console.warn(`Chain: RPC_URL is set but the node is not answering (${chain.error}). Records wait until it is back. For local Hardhat, run "npx hardhat node" and deploy first, or clear RPC_URL for local mode.`)
  else console.info('Chain: local mode (records are batched but not sent on-chain)')
  if (config.demoMode) console.info('Demo mode: OTP and 2FA codes are returned in API responses')

  // Peringatan bukti terlambat: saat start, lalu berkala (default tiap 60 menit)
  const deadlines = () => {
    try {
      const r = checkDeadlines(db)
      if (r.warned) console.info(`[deadlines] ${r.warned} overdue proof(s) warned across ${r.ppius} agency(ies)`)
    } catch (err) {
      console.error('[deadlines]', err)
    }
  }
  deadlines()
  setInterval(deadlines, config.deadlineCheckMinutes * 60_000)

  // Tulis catatan tertunda saat start, lalu berkala (default tiap 60 menit)
  await anchorPending(db).catch((err) => console.error('[anchor]', err))
  setInterval(() => anchorPending(db).catch((err) => console.error('[anchor]', err)), config.anchorIntervalMinutes * 60_000)
})
