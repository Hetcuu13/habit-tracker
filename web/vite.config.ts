import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

function localHabitsJsonPlugin(): Plugin {
  const dataFile = path.resolve(import.meta.dirname, '../data/habits.json')

  return {
    name: 'local-habits-json-sync',
    configureServer(server) {
      server.middlewares.use('/api/habits', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(dataFile)) {
              res.statusCode = 404
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'habits.json not found' }))
              return
            }
            const raw = fs.readFileSync(dataFile, 'utf-8')
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(raw)
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: String(err) }))
          }
          return
        }

        if (req.method === 'POST' || req.method === 'PUT') {
          let body = ''
          req.on('data', (chunk) => {
            body += chunk.toString()
          })
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body)
              fs.mkdirSync(path.dirname(dataFile), { recursive: true })
              const tmpFile = `${dataFile}.tmp.${Date.now()}`
              fs.writeFileSync(tmpFile, `${JSON.stringify(parsed, null, 2)}\n`, 'utf-8')
              fs.renameSync(tmpFile, dataFile)
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json; charset=utf-8')
              res.end(JSON.stringify({ ok: true, updatedAt: parsed.updatedAt ?? new Date().toISOString() }))
            } catch (err) {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: String(err) }))
            }
          })
          return
        }

        next()
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localHabitsJsonPlugin()],
  server: {
    host: true,
    port: 5173,
  },
})
