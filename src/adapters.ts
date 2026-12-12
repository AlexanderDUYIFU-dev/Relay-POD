import { z } from 'zod'
import type { State } from '@prisma/client'

const text = z.string().trim().min(1).max(100)
export const query = z.object({
  carrierCode: z.enum(['ARC', 'TIDE']),
  trackingNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,36}$/),
})
export const batch = query.extend({
  events: z.array(z.record(z.string(), z.json())).min(1).max(100),
})
const arc = z.object({
  id: text,
  scan: text,
  when: z.iso.datetime({ offset: true }),
  city: text,
  receipt: text.optional(),
})
const tide = z.object({
  key: text,
  checkpoint: z.object({
    code: z.number().int(),
    unix: z.number().int().min(0).max(4102444800),
    hub: text,
  }),
  slip: text.optional(),
})
const arcCodes = new Map<string, State>([
  ['NEW', 'LABEL_CREATED'],
  ['MOVE', 'IN_TRANSIT'],
  ['HOLD', 'EXCEPTION'],
  ['VAN', 'OUT_FOR_DELIVERY'],
  ['OK', 'DELIVERED'],
])
const tideCodes = new Map<number, State>([
  [1, 'LABEL_CREATED'],
  [3, 'IN_TRANSIT'],
  [5, 'EXCEPTION'],
  [7, 'OUT_FOR_DELIVERY'],
  [9, 'DELIVERED'],
])

export function normalize(carrier: string, raw: unknown) {
  if (carrier === 'ARC') {
    const a = arc.parse(raw)
    const at = new Date(a.when)
    z.date().parse(at)
    return {
      sourceId: a.id,
      state: arcCodes.get(a.scan) ?? 'UNKNOWN',
      at,
      place: a.city,
      receipt: a.receipt ?? null,
    }
  }
  if (carrier !== 'TIDE') throw Error('UNSUPPORTED_CARRIER')
  const { key, checkpoint: c, slip } = tide.parse(raw)
  return {
    sourceId: key,
    state: tideCodes.get(c.code) ?? 'UNKNOWN',
    at: new Date(c.unix * 1000),
    place: c.hub,
    receipt: slip ?? null,
  }
}

type Entry = ReturnType<typeof normalize>
const rank: Record<State, number> = {
  UNKNOWN: 0,
  LABEL_CREATED: 1,
  IN_TRANSIT: 2,
  EXCEPTION: 3,
  OUT_FOR_DELIVERY: 4,
  DELIVERED: 5,
}

export function reconstruct<T extends Entry>(input: T[]) {
  const events = [...input].sort(
    (a, b) =>
      a.at.getTime() - b.at.getTime() ||
      rank[a.state] - rank[b.state] ||
      (a.sourceId < b.sourceId ? -1 : a.sourceId > b.sourceId ? 1 : 0),
  )
  const delivery = events.findLast((e) => e.state === 'DELIVERED')
  const current = delivery ?? events.findLast((e) => e.state !== 'UNKNOWN')
  return {
    events,
    currentStatus: current?.state ?? 'UNKNOWN',
    delivery,
    warnings: events
      .filter((e) => e.state === 'UNKNOWN' || (delivery && e.at > delivery.at))
      .map((e) => 'Check source event ' + e.sourceId + ' (' + e.state + ')'),
  }
}
