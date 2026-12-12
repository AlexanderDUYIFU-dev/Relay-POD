import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, reconstruct } from '../src/adapters'
import fixtures from '../src/fixtures.json'
test('UTC, distinct contracts, stale input and unmapped source', () => {
  const [a, b] = fixtures.map((f) =>
    reconstruct(f.events.map((e) => normalize(f.carrierCode, e))),
  )
  assert.equal(a.events[0].at.toISOString(), '2026-09-16T01:40:00.000Z')
  assert.equal(a.currentStatus, 'DELIVERED')
  assert.equal(b.currentStatus, 'EXCEPTION')
  assert.equal(b.warnings.length, 1)
  assert.throws(() =>
    normalize('ARC', { ...fixtures[0].events[0], when: '2026-09-17T10:00:00' }),
  )
})
test('identical timestamps are independent of arrival and tie by source id', () => {
  const rows = ['z', 'a', 'b'].map((id) =>
    normalize('ARC', {
      ...fixtures[0].events[0],
      id,
      scan: id === 'b' ? 'MOVE' : 'OK',
    }),
  )
  const r = reconstruct(rows)
  assert.deepEqual(r, reconstruct(rows.reverse()))
  assert.equal(r.delivery?.sourceId, 'z')
  assert.equal(
    reconstruct([...rows, { ...rows[2], at: new Date('2030-01-01') }])
      .currentStatus,
    'DELIVERED',
  )
})
