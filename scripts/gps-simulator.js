// Simulated GPS collar: walks a loop in Park Jordana (Kraków) and reports positions to
// Traccar with the OsmAnd protocol - the same one real trackers / the Traccar Client app use.
//
//   npm run gps:sim -- --id 123456789012345            device id (IMEI) set on the pet
//   options: --interval 5   seconds between reports
//            --speed 1.4    walking speed in m/s
//            --history 30   first send the last N minutes of the walk (so a trail shows up at once)
//            --server http://localhost:5055
/* eslint-disable no-console */
const { request } = require('../api/http')

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}

const id = arg('id')
const interval = Number(arg('interval', 5))
const speed = Number(arg('speed', 1.4))
const historyMinutes = Number(arg('history', 30))
const server = arg('server', 'http://localhost:5055')

// loop around the park (lat, lon)
const ROUTE = [
  [50.06345, 19.91490], [50.06420, 19.91655], [50.06490, 19.91830], [50.06440, 19.92010],
  [50.06330, 19.92075], [50.06225, 19.92020], [50.06170, 19.91860], [50.06205, 19.91680],
  [50.06270, 19.91545]
]

const toRad = d => d * Math.PI / 180
function distance ([lat1, lon1], [lat2, lon2]) {
  const R = 6371000
  const a = Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
function bearing ([lat1, lon1], [lat2, lon2]) {
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2))
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1))
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
}

const segments = ROUTE.map((p, i) => [p, ROUTE[(i + 1) % ROUTE.length]])
const loopLength = segments.reduce((sum, [a, b]) => sum + distance(a, b), 0)

// position after walking `meters` along the loop (+ a little GPS jitter)
function positionAt (meters) {
  let left = meters % loopLength
  for (const [a, b] of segments) {
    const len = distance(a, b)
    if (left <= len) {
      const t = left / len
      const jitter = () => (Math.random() - 0.5) * 0.00006
      return { lat: a[0] + (b[0] - a[0]) * t + jitter(), lon: a[1] + (b[1] - a[1]) * t + jitter(), course: bearing(a, b) }
    }
    left -= len
  }
}

async function report (meters, time, battery) {
  const p = positionAt(meters)
  const query = new URLSearchParams({
    id,
    lat: p.lat.toFixed(6),
    lon: p.lon.toFixed(6),
    timestamp: Math.round(time / 1000),
    speed: (speed * 1.943844).toFixed(2), // OsmAnd speed is in knots
    bearing: p.course.toFixed(0),
    accuracy: (5 + Math.random() * 10).toFixed(0),
    batt: battery.toFixed(0)
  })
  const res = await request(`${server}/?${query}`, { method: 'POST' })
  return { ...p, status: res.status }
}

async function main () {
  if (!id) {
    console.error('usage: npm run gps:sim -- --id <device id / IMEI set on the pet>')
    process.exit(1)
  }
  console.log(`simulating tracker ${id}: loop of ${Math.round(loopLength)} m, ${speed} m/s, report every ${interval} s -> ${server}`)
  let battery = 87
  let meters = 0
  const now = Date.now()

  // backfill: the last N minutes of the walk, one point per interval
  const steps = Math.floor(historyMinutes * 60 / interval)
  for (let i = steps; i > 0; i--) {
    await report(meters, now - i * interval * 1000, battery)
    meters += speed * interval
  }
  if (steps) {
    console.log(`sent ${steps} past positions (${historyMinutes} min)`)
  }

  const tick = async () => {
    battery = Math.max(5, battery - 0.02)
    const p = await report(meters, Date.now(), battery)
    meters += speed * interval
    const note = p.status === 200 ? '' : `  <- HTTP ${p.status}${p.status === 400 ? ' (device not registered in Traccar? set the id on a pet first)' : ''}`
    console.log(`${new Date().toLocaleTimeString('pl-PL')}  ${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}  battery ${battery.toFixed(0)}%${note}`)
  }
  await tick()
  setInterval(() => tick().catch(e => console.error('send failed:', e.message)), interval * 1000)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
