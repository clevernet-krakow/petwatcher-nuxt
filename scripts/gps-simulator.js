// Simulated GPS collars: each walks its own loop in Kraków and reports positions to
// Traccar with the OsmAnd protocol - the same one real trackers / the Traccar Client app use.
//
//   npm run gps:sim -- --id 123456789012345                   one collar
//   npm run gps:sim -- --id 123456789012345,123456789012346   several at once (one per id)
//   npm run gps:sim:auto                                      every tracker set on a pet, picked up
//                                                             automatically (checks Traccar every 10 s)
//   options: --route jordan,blonia  routes for the ids in order (default: jordan, blonia, planty, ...)
//            --interval 5           seconds between reports
//            --history 30           first send the last N minutes of each walk (instant trail)
//            --server http://localhost:5055
//            --poll 10              (auto) seconds between checks for new trackers
/* eslint-disable no-console */
const { request } = require('../api/http')
const { loadEnv } = require('./load-env')

const args = process.argv.slice(2)
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}

const ids = String(arg('id', '')).split(',').map(s => s.trim()).filter(Boolean)
const interval = Number(arg('interval', 5))
const historyMinutes = Number(arg('history', 30))
const server = arg('server', 'http://localhost:5055')
const auto = args.includes('--auto')
const pollSeconds = Number(arg('poll', 10))

// loops (lat, lon) with a walking speed and a starting battery level, so every pet looks different
const ROUTES = {
  jordan: {
    name: 'Park Jordana',
    speed: 1.4,
    battery: 87,
    points: [
      [50.06345, 19.91490], [50.06420, 19.91655], [50.06490, 19.91830], [50.06440, 19.92010],
      [50.06330, 19.92075], [50.06225, 19.92020], [50.06170, 19.91860], [50.06205, 19.91680],
      [50.06270, 19.91545]
    ]
  },
  blonia: {
    name: 'Błonia',
    speed: 1.9,
    battery: 63,
    points: [
      [50.06030, 19.91700], [50.05960, 19.91200], [50.05850, 19.90700], [50.05700, 19.90350],
      [50.05560, 19.90600], [50.05610, 19.91250], [50.05760, 19.91750], [50.05920, 19.91900]
    ]
  },
  planty: {
    name: 'Planty',
    speed: 1.1,
    battery: 41,
    points: [
      [50.06550, 19.94050], [50.06500, 19.94550], [50.06300, 19.94700], [50.05900, 19.94600],
      [50.05600, 19.94200], [50.05650, 19.93750], [50.06000, 19.93300], [50.06400, 19.93500]
    ]
  },
  zakrzowek: {
    name: 'Zakrzówek',
    speed: 1.6,
    battery: 95,
    points: [
      [50.03850, 19.90650], [50.03950, 19.91050], [50.03800, 19.91400], [50.03550, 19.91300],
      [50.03450, 19.90900], [50.03600, 19.90550]
    ]
  }
}
const ROUTE_NAMES = Object.keys(ROUTES)
const chosenRoutes = String(arg('route', '')).split(',').map(s => s.trim()).filter(Boolean)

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

// one simulated collar walking one route
function createCollar (id, routeName, startMeters = 0) {
  const route = ROUTES[routeName]
  const segments = route.points.map((p, i) => [p, route.points[(i + 1) % route.points.length]])
  const loopLength = segments.reduce((sum, [a, b]) => sum + distance(a, b), 0)
  const collar = { id, route, loopLength, meters: startMeters % loopLength, battery: route.battery }

  // position after walking `meters` along the loop (+ a little GPS jitter)
  collar.positionAt = (meters) => {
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

  collar.report = async (time) => {
    const p = collar.positionAt(collar.meters)
    // a bit of variation: short stops (sniffing) and slightly uneven pace
    const moving = Math.random() > 0.15
    const speed = moving ? route.speed * (0.8 + Math.random() * 0.4) : 0
    const query = new URLSearchParams({
      id,
      lat: p.lat.toFixed(6),
      lon: p.lon.toFixed(6),
      timestamp: Math.round(time / 1000),
      speed: (speed * 1.943844).toFixed(2), // OsmAnd speed is in knots
      bearing: p.course.toFixed(0),
      accuracy: (5 + Math.random() * 10).toFixed(0),
      batt: collar.battery.toFixed(0)
    })
    collar.meters += speed * interval
    collar.battery = Math.max(5, collar.battery - 0.02)
    const res = await request(`${server}/?${query}`, { method: 'POST' })
    return { ...p, status: res.status }
  }
  return collar
}

const collars = new Map() // id -> collar

async function backfill (collar, minutes) {
  const steps = Math.floor(minutes * 60 / interval)
  const now = Date.now()
  for (let i = steps; i > 0; i--) {
    await collar.report(now - i * interval * 1000)
  }
  return steps
}

async function tick () {
  if (!collars.size) {
    return
  }
  const results = await Promise.all([...collars.values()].map(async (c) => {
    try {
      const p = await c.report(Date.now())
      const note = p.status === 200 ? '' : ` HTTP ${p.status}${p.status === 400 ? ' (not set on a pet yet)' : ''}`
      return `${c.id.slice(-4)}: ${p.lat.toFixed(5)},${p.lon.toFixed(5)} ${c.battery.toFixed(0)}%${note}`
    } catch (e) {
      return `${c.id.slice(-4)}: send failed (${e.message})`
    }
  }))
  console.log(`${new Date().toLocaleTimeString('pl-PL')}  ${results.join('  |  ')}`)
}

// ---- auto mode: simulate every tracker registered in Traccar (i.e. set on a pet) ----

const SIMULATED_FLAG = 'petwatcherSimulated'
const REAL_TRACKER_RECENT_MS = 2 * 60 * 1000

// stable per id, so after a restart every pet walks its old route
function hash (text) {
  let h = 0
  for (const ch of text) {
    h = (h * 31 + ch.charCodeAt(0)) >>> 0
  }
  return h
}

function traccarApi () {
  const env = loadEnv()
  const url = (env.TRACCAR_URL || 'http://localhost:8082').replace(/\/$/, '')
  if (!env.TRACCAR_USER || !env.TRACCAR_PASSWORD) {
    throw new Error('set TRACCAR_USER and TRACCAR_PASSWORD in .env')
  }
  const headers = { Authorization: 'Basic ' + Buffer.from(`${env.TRACCAR_USER}:${env.TRACCAR_PASSWORD}`).toString('base64') }
  return async (path, options = {}) => {
    const res = await request(`${url}/api${path}`, { ...options, headers })
    if (res.status >= 400) {
      throw new Error(`Traccar ${path}: HTTP ${res.status}`)
    }
    return res.data
  }
}

async function autoMode () {
  const api = traccarApi()
  const skipped = new Set() // real trackers, reported once

  const sync = async () => {
    let devices
    try {
      devices = await api('/devices')
    } catch (e) {
      console.error(`cannot read devices from Traccar: ${e.message}`)
      return
    }
    const ids = new Set(devices.map(d => d.uniqueId))
    for (const id of [...collars.keys()]) {
      if (!ids.has(id)) {
        collars.delete(id)
        console.log(`collar ${id}: tracker removed from Traccar - stopped`)
      }
    }
    for (const device of devices) {
      const id = device.uniqueId
      if (collars.has(id)) {
        continue
      }
      const ours = device.attributes && device.attributes[SIMULATED_FLAG]
      const recent = device.lastUpdate && Date.now() - new Date(device.lastUpdate) < REAL_TRACKER_RECENT_MS
      if (!ours && recent) {
        // something else (a phone with Traccar Client, a real collar) is sending - leave it alone
        if (!skipped.has(id)) {
          skipped.add(id)
          console.log(`tracker ${id} (${device.name}) is sending real positions - not simulated`)
        }
        continue
      }
      skipped.delete(id)
      if (!ours) {
        await api(`/devices/${device.id}`, { method: 'PUT', body: { ...device, attributes: { ...device.attributes, [SIMULATED_FLAG]: true } } })
      }
      const h = hash(id)
      const collar = createCollar(id, ROUTE_NAMES[h % ROUTE_NAMES.length], h % 5000)
      collars.set(id, collar)
      // a brand-new tracker gets a short trail right away
      const steps = device.positionId ? 0 : await backfill(collar, Math.min(historyMinutes, 15))
      console.log(`collar ${id} (${device.name}): ${collar.route.name}, ~${collar.route.speed} m/s${steps ? `, ${steps} past positions` : ''}`)
    }
  }

  console.log(`auto mode: simulating every tracker set on a pet (checking Traccar every ${pollSeconds} s, reporting every ${interval} s)`)
  await sync()
  setInterval(() => sync().catch(e => console.error('sync failed:', e.message)), pollSeconds * 1000)
  setInterval(() => tick().catch(e => console.error('tick failed:', e.message)), interval * 1000)
}

// ---- fixed list of ids ----

async function main () {
  if (auto) {
    return autoMode()
  }
  if (!ids.length) {
    console.error('usage: npm run gps:sim -- --id <device id / IMEI set on a pet>[,<another id>...]   or   npm run gps:sim:auto')
    process.exit(1)
  }
  ids.forEach((id, i) => {
    const routeName = chosenRoutes[i] || ROUTE_NAMES[i % ROUTE_NAMES.length]
    if (!ROUTES[routeName]) {
      throw new Error(`unknown route "${routeName}" (available: ${ROUTE_NAMES.join(', ')})`)
    }
    collars.set(id, createCollar(id, routeName))
  })
  for (const c of collars.values()) {
    console.log(`collar ${c.id}: ${c.route.name}, loop ${Math.round(c.loopLength)} m, ~${c.route.speed} m/s, battery ${c.route.battery}%`)
  }
  console.log(`reporting every ${interval} s -> ${server}`)
  if (historyMinutes) {
    let steps = 0
    for (const c of collars.values()) {
      steps = await backfill(c, historyMinutes)
    }
    console.log(`sent ${steps} past positions per collar (${historyMinutes} min)`)
  }
  await tick()
  setInterval(tick, interval * 1000)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
