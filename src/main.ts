import { createServer } from './server'
import { recover } from './jobs'
const app = createServer(true)
await recover()
await app.listen({
  port: Number(process.env.PORT ?? 4173),
  host: process.env.HOST ?? '127.0.0.1',
})
