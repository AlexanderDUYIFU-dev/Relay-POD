import Fastify from 'fastify'
import files from '@fastify/static'
import { resolve } from 'node:path'
import { ZodError } from 'zod'
import { db, enqueue, run } from './jobs'
import { query, reconstruct } from './adapters'

export function createServer(web = false) {
  const app = Fastify({ logger: web })
  if (web) app.register(files, { root: resolve('dist') })
  app.setErrorHandler((err: any, req, res) => {
    const status =
      err instanceof ZodError
        ? 400
        : err.code === 'P2025'
          ? 404
          : (err.statusCode ?? 500)
    if (status >= 500) req.log.error({ code: err.code }, 'Request failed')
    res
      .code(status)
      .send({
        error:
          status === 400
            ? 'Invalid input'
            : status === 404
              ? 'Not found'
              : 'Request failed',
        requestId: req.id,
      })
  })
  app.get('/health', async () => {
    await db.$queryRaw`SELECT 1`
    return { ok: true }
  })
  const base = '/api/v1'
  app.post(base + '/imports', async (req, res) => {
    const job = await run((await enqueue(req.body)).id)
    return res.code(job.status === 'FAILED' ? 422 : 201).send(job)
  })
  type Id = { Params: { id: string } }
  app.get<Id>(base + '/jobs/:id', (req) =>
    db.ingestionJob.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { raw: { orderBy: { position: 'asc' } } },
    }),
  )
  app.post<Id>(base + '/jobs/:id/retry', async (req, res) => {
    const job = await run(req.params.id)
    return res.code(job.status === 'FAILED' ? 409 : 200).send(job)
  })
  app.get(base + '/shipments', async (req) => {
    const key = query.parse(req.query)
    const { events, ...shipment } = await db.shipment.findUniqueOrThrow({
      where: { carrierCode_trackingNumber: key },
      include: { events: true, carrier: true, proof: true },
    })
    return { ...shipment, ...reconstruct(events) }
  })
  for (const part of ['status', 'events', 'proof'] as const) {
    app.get<Id>(base + '/shipments/:id/' + part, async (req) => {
      const shipment = await db.shipment.findUniqueOrThrow({
        where: { id: req.params.id },
        include: { events: true, proof: true },
      })
      const r = reconstruct(shipment.events)
      if (part === 'status')
        return { currentStatus: r.currentStatus, warnings: r.warnings }
      return part === 'events' ? r.events : { proof: shipment.proof }
    })
  }
  return app
}
