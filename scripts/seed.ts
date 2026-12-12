import fixtures from '../src/fixtures.json'
import { db, enqueue, run } from '../src/jobs'
try {
  for (const fixture of fixtures) {
    const job = await run((await enqueue(fixture)).id)
    if (job.status !== 'SUCCEEDED') throw Error(job.error ?? 'Seed failed')
    console.log(fixture.trackingNumber, job.status, job.cursor)
  }
} finally {
  await db.$disconnect()
}
