import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './web.css'

type Shipment = {
  trackingNumber: string
  carrier: { name: string }
  currentStatus: string
  warnings: string[]
  proof: { signedAt: string; receipt: string } | null
  events: {
    id: string
    at: string
    place: string
    state: string
    sourceId: string
  }[]
}
const label = (s: string) =>
  s
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase())
const date = (s: string) =>
  new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(s))
function App() {
  const [code, setCode] = useState('ARC'),
    [number, setNumber] = useState('ARC-1042')
  const [shipment, setShipment] = useState<Shipment>(),
    [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function track(carrierCode: string, trackingNumber: string) {
    setMessage('')
    setBusy(true)
    setShipment(undefined)
    try {
      const response = await fetch(
        '/api/v1/shipments?' +
          new URLSearchParams({ carrierCode, trackingNumber }),
      )
      if (!response.ok) {
        setMessage(
          response.status === 404
            ? 'Shipment not found. Check carrier and number.'
            : 'Unable to look up this number.',
        )
        return
      }
      setShipment(await response.json())
    } catch {
      setMessage('Connection lost. Start the local service and try again.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void track(code, number)
  }, [])
  const s = shipment
  return (
    <>
      <header>
        <div>
          <strong>
            <i>↗</i> relay
          </strong>
          <span>Tracking workspace</span>
          <small>Fixture data</small>
        </div>
      </header>
      <main>
        <p className="eyebrow">OPERATIONS &nbsp; / &nbsp; SHIPMENTS</p>
        <h1>Track a shipment</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void track(code, number)
          }}
        >
          <select
            aria-label="Carrier"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <option value="ARC">Arc Express</option>
            <option value="TIDE">Tide Freight</option>
          </select>
          <input
            required
            aria-label="Tracking number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
          <button disabled={busy}>
            {busy ? 'Searching…' : 'Track shipment'}
          </button>
        </form>
        <div className="examples">
          Demo numbers{' '}
          {['ARC-1042', 'TIDE-208'].map((n) => (
            <button
              disabled={busy}
              key={n}
              onClick={() => {
                const c = n.split('-')[0]
                setNumber(n)
                setCode(c)
                void track(c, n)
              }}
            >
              {n}
            </button>
          ))}
        </div>
        {message && <aside role="alert">{message}</aside>}
        {s && (
          <>
            <section>
              <div>
                <p className="eyebrow">
                  {s.carrier.name} &nbsp; / &nbsp; {s.trackingNumber}
                </p>
                <h2>{label(s.currentStatus)}</h2>
              </div>
              <span className="route">
                {s.events.at(0)?.place} &nbsp; → &nbsp; {s.events.at(-1)?.place}
              </span>
            </section>
            {s.warnings.map((w) => (
              <aside role="alert" key={w}>
                {w}
              </aside>
            ))}
            <article>
              <div className="timeline">
                <h3>
                  Shipment history <small>UTC</small>
                </h3>
                <ol>
                  {[...s.events].reverse().map((e) => (
                    <li key={e.id}>
                      <time>{date(e.at)}</time>
                      <b>{label(e.state)}</b>
                      <div>
                        {e.place} · {e.sourceId}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="pod">
                <p className="eyebrow">PROOF OF DELIVERY</p>
                {s.proof ? (
                  <>
                    <h3>✓ Signed</h3>
                    <div>{date(s.proof.signedAt)} UTC</div>
                    <hr />
                    <p>Receipt reference</p>
                    <code>{s.proof.receipt}</code>
                  </>
                ) : (
                  <p>Receipt pending</p>
                )}
              </div>
            </article>
          </>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
