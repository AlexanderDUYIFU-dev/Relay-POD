import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { db, enqueue, run, recover } from '../src/jobs'
import { createServer } from '../src/server'
import fixtures from '../src/fixtures.json'
const app = createServer()
const sample = (i = 0) => ({
  ...fixtures[i],
  trackingNumber: randomUUID().toUpperCase(),
})
const base = '/api/v1'
after(async () => {
  await app.close()
  await db.$disconnect()
})

test('duplicate import, raw provenance, reverse order, consistent POD and status', async () => {
  const f = sample()
  const send = (events: unknown[]) =>
    app.inject({
      method: 'POST',
      url: base + '/imports',
      payload: { ...f, events },
    })
  const first = await send(f.events)
  assert.equal(first.statusCode, 201)
  const second = await send([...f.events].reverse())
  assert.equal(second.json().cursor, 4)
  const id = second.json().shipmentId
  const path = base + '/shipments/' + id
  const list = (await app.inject(path + '/events')).json()
  assert.deepEqual(
    list.map((e: any) => e.sourceId),
    ['a1', 'a2', 'a3', 'a4'],
  )
  assert.equal(
    (await app.inject(path + '/proof')).json().proof.receipt,
    'POD-1042-9C',
  )
  assert.equal(
    (await app.inject(path + '/status')).json().currentStatus,
    'DELIVERED',
  )
  const job = (await app.inject(base + '/jobs/' + first.json().id)).json()
  assert.equal(job.raw[0].id, list[3].rawId)
  assert.equal(
    await db.rawCarrierEvent.count({ where: { job: { shipmentId: id } } }),
    8,
  )
  const conflict = await send([{ ...f.events[0], city: 'Other' }])
  assert.equal(conflict.json().error, 'CONFLICTING_SOURCE_ID')
})
test('PostgreSQL rejects duplicate shipment and orphan job', async () => {
  const f = sample()
  await enqueue(f)
  await assert.rejects(
    db.shipment.create({
      data: { carrierCode: f.carrierCode, trackingNumber: f.trackingNumber },
    }),
    { code: 'P2002' },
  )
  await assert.rejects(
    db.ingestionJob.create({ data: { shipmentId: 'missing' } }),
    { code: 'P2003' },
  )
})
test('transient interruption resumes at committed cursor via retry route', async () => {
  const job = await enqueue(sample(1))
  const failed = await run(job.id, (i) => {
    if (i === 1) throw Error('fixture interruption')
  })
  assert.equal(failed.cursor, 1)
  assert.equal(failed.status, 'FAILED')
  const result = (
    await app.inject({
      method: 'POST',
      url: base + '/jobs/' + job.id + '/retry',
    })
  ).json()
  assert.equal(result.status, 'SUCCEEDED')
  assert.equal(result.attempts, 2)
  assert.equal(result.cursor, 3)
})
test('boot reclaims interrupted jobs, concurrent claim only runs once', async () => {
  const job = await enqueue(sample())
  await db.ingestionJob.update({
    where: { id: job.id },
    data: { status: 'RUNNING', attempts: 1 },
  })
  await recover()
  assert.equal((await run(job.id)).attempts, 2)
  const next = await enqueue(sample())
  await Promise.all([run(next.id), run(next.id)])
  assert.equal((await run(next.id)).attempts, 1)
})
test('HTTP validation, missing data and capped retry on permanent failure', async () => {
  assert.equal((await app.inject('/health')).statusCode, 200)
  assert.equal((await app.inject(base + '/shipments')).statusCode, 400)
  assert.equal(
    (
      await app.inject(
        base + '/shipments?carrierCode=ARC&trackingNumber=MISSING-0',
      )
    ).statusCode,
    404,
  )
  const error = await app.inject({
    method: 'POST',
    url: base + '/imports',
    payload: { ...sample(), events: [{}] },
  })
  assert.equal(error.statusCode, 422)
  assert.equal(error.json().error, 'INVALID_EVENT')
  for (let i = 0; i < 4; i++) await run(error.json().id)
  assert.equal((await run(error.json().id)).attempts, 3)
})
