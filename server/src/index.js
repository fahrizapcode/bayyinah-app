import { createApp } from './app.js'
import { config } from './config.js'
import { anchorPending } from './anchor.js'
import { chainInfo } from './chain.js'
import { checkDeadlines } from './services.js'

const { app, db } = createApp()

app.listen(config.port, async () => {
  const chain = await chainInfo().catch((err) => ({ mode: `error: ${err.message}` }))
  console.info(`Bayyinah API on http://localhost:${config.port}`)
  console.info(`Chain: ${chain.mode === 'onchain' ? `${chain.network} (chainId ${chain.chainId}, registry ${chain.registry})` : chain.mode}`)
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
