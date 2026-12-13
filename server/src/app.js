import express from 'express'
import multer from 'multer'
import { openDb } from './db.js'
import { config } from './config.js'
import publicRoutes from './routes/public.js'
import pilgrimRoutes from './routes/pilgrim.js'
import ppiuRoutes from './routes/ppiu.js'
import verifierRoutes from './routes/verifier.js'
import { toIndonesian } from './messages.js'

export function createApp({ dbPath = config.dbPath } = {}) {
  const db = openDb(dbPath)

  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '200kb' }))

  app.use('/api', publicRoutes(db))
  app.use('/api/pilgrim', pilgrimRoutes(db))
  app.use('/api/ppiu', ppiuRoutes(db))
  app.use('/api/verifier', verifierRoutes(db))
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found', errorId: toIndonesian('Not found') }))

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err instanceof multer.MulterError ? 400 : 500)
    if (status >= 500) console.error(err)
    const message = status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message
    res.status(status).json({ error: message, errorId: toIndonesian(message) })
  })

  return { app, db }
}
