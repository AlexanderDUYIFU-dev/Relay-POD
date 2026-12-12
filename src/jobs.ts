import { PrismaClient, Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { batch, normalize, reconstruct } from './adapters'

export const db = new PrismaClient()
const carriers = { ARC: 'Arc Express', TIDE: 'Tide Freight' }

export async function enqueue(input: unknown) {
  const { carrierCode, trackingNumber, events } = batch.parse(input)
  return db.$transaction(async (tx) => {
    await tx.carrier.upsert({
      where: { code: carrierCode },
      update: {},
      create: { code: carrierCode, name: carriers[carrierCode] },
    })
    const shipment = await tx.shipment.upsert({
      where: { carrierCode_trackingNumber: { carrierCode, trackingNumber } },
      update: {},
      create: { carrierCode, trackingNumber },
    })
    return tx.ingestionJob.create({
      data: {
        shipmentId: shipment.id,
        raw: {
          create: events.map((payload, position) => ({
            payload: payload as Prisma.InputJsonObject,
            position,
          })),
        },
      },
    })
  })
}

async function advance(id: string) {
  return db.$transaction(async (tx) => {
    const job = await tx.ingestionJob.findUniqueOrThrow({
      where: { id },
      include: { shipment: true },
    })
    const { cursor, shipmentId } = job
    const raw = await tx.rawCarrierEvent.findUnique({
      where: { jobId_position: { jobId: id, position: cursor } },
    })
    if (!raw) {
      await tx.ingestionJob.update({
        where: { id },
        data: { status: 'SUCCEEDED' },
      })
      return true
    }
    const e = normalize(job.shipment.carrierCode, raw.payload)
    // Serialize different jobs for one shipment before deriving the current proof.
    await tx.$queryRaw`SELECT id FROM "Shipment" WHERE id=${shipmentId} FOR UPDATE`
    const stored = await tx.trackingEvent.upsert({
      where: { shipmentId_sourceId: { shipmentId, sourceId: e.sourceId } },
      create: { ...e, shipmentId, rawId: raw.id },
      update: {},
    })
    if (
      stored.state !== e.state ||
      +stored.at !== +e.at ||
      stored.place !== e.place ||
      stored.receipt !== e.receipt
    )
      throw Error('CONFLICTING_SOURCE_ID')
    if (e.state === 'DELIVERED') {
      const { delivery } = reconstruct(
        await tx.trackingEvent.findMany({ where: { shipmentId } }),
      )
      if (delivery?.receipt) {
        const data = {
          signedAt: delivery.at,
          receipt: delivery.receipt,
          sourceId: delivery.sourceId,
        }
        await tx.proofOfDelivery.upsert({
          where: { shipmentId },
          create: { shipmentId, ...data },
          update: data,
        })
      } else await tx.proofOfDelivery.deleteMany({ where: { shipmentId } })
    }
    await tx.ingestionJob.update({
      where: { id },
      data: { cursor: { increment: 1 } },
    })
    return false
  })
}

export async function run(id: string, beforeRow?: (cursor: number) => void) {
  const claim = await db.ingestionJob.updateMany({
    where: { id, status: { in: ['QUEUED', 'FAILED'] }, attempts: { lt: 3 } },
    data: { status: 'RUNNING', attempts: { increment: 1 }, error: null },
  })
  if (claim.count) {
    try {
      let cursor = (await db.ingestionJob.findUniqueOrThrow({ where: { id } }))
        .cursor
      do {
        beforeRow?.(cursor++)
      } while (!(await advance(id)))
    } catch (err) {
      const error =
        err instanceof ZodError
          ? 'INVALID_EVENT'
          : err instanceof Error && err.message === 'CONFLICTING_SOURCE_ID'
            ? err.message
            : 'PROCESSING_FAILED'
      await db.ingestionJob.update({
        where: { id },
        data: { status: 'FAILED', error },
      })
    }
  }
  return db.ingestionJob.findUniqueOrThrow({ where: { id } })
}

// Called only before this single process starts accepting connections.
export async function recover() {
  await db.ingestionJob.updateMany({
    where: { status: 'RUNNING' },
    data: { status: 'FAILED', error: 'INTERRUPTED' },
  })
  const pending = await db.ingestionJob.findMany({
    where: {
      OR: [
        { status: 'QUEUED' },
        { status: 'FAILED', error: 'INTERRUPTED', attempts: { lt: 3 } },
      ],
    },
  })
  for (const job of pending) await run(job.id)
}
