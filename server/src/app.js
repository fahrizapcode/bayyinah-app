import express from 'express'
import multer from 'multer'
import { openDb } from './db.js'
import { config } from './config.js'
import { isEmpty, seed } from './seed.js'
import publicRoutes from './routes/public.js'
import pilgrimRoutes from './routes/pilgrim.js'
import ppiuRoutes from './routes/ppiu.js'
import verifierRoutes from './routes/verifier.js'

export function createApp({ dbPath = config.dbPath } = {}) {
  const db = openDb(dbPath)
  if (isEmpty(db)) seed(db)

  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '200kb' }))

  app.use('/api', publicRoutes(db))
  app.use('/api/pilgrim', pilgrimRoutes(db))
  app.use('/api/ppiu', ppiuRoutes(db))
  app.use('/api/verifier', verifierRoutes(db))
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err instanceof multer.MulterError ? 400 : 500)
    if (status >= 500) console.error(err)
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message })
  })

  return { app, db }
}
