const { request } = require('./http')

// Client for the Traccar GPS server (https://www.traccar.org/traccar-api/), used with a
// service account (TRACCAR_URL / TRACCAR_USER / TRACCAR_PASSWORD). Pets point to a Traccar
// device by its uniqueId (the tracker's IMEI / identifier), stored in pet.gpsDeviceId.

class TraccarUnavailable extends Error {}

function config () {
  const { TRACCAR_URL: url, TRACCAR_USER: user, TRACCAR_PASSWORD: password } = process.env
  if (!url || !user || !password) {
    throw new TraccarUnavailable('Traccar is not configured')
  }
  return { url: url.replace(/\/$/, ''), auth: 'Basic ' + Buffer.from(`${user}:${password}`).toString('base64') }
}

async function api (path, options = {}) {
  const { url, auth } = config()
  let res
  try {
    res = await request(`${url}/api${path}`, { ...options, headers: { Authorization: auth } })
  } catch (e) {
    throw new TraccarUnavailable(`Traccar unreachable: ${e.message}`)
  }
  if (res.status === 401) {
    throw new TraccarUnavailable('Traccar rejected the service account')
  }
  if (res.status >= 400) {
    throw new Error(`Traccar ${options.method || 'GET'} ${path}: ${res.status} ${JSON.stringify(res.data)}`)
  }
  return res.data
}

async function findDevice (uniqueId) {
  const devices = await api(`/devices?uniqueId=${encodeURIComponent(uniqueId)}`)
  return devices[0] || null
}

// Registers the tracker in Traccar (it drops positions from unknown devices)
async function ensureDevice (uniqueId, name) {
  return await findDevice(uniqueId) || api('/devices', { method: 'POST', body: { name, uniqueId } })
}

const KNOTS_TO_KMH = 1.852

// Traccar position -> what the app needs
function simplify (p) {
  return {
    lat: p.latitude,
    lon: p.longitude,
    time: p.fixTime,
    speedKmh: Math.round((p.speed || 0) * KNOTS_TO_KMH * 10) / 10,
    course: p.course,
    accuracy: p.accuracy || null,
    battery: p.attributes && p.attributes.batteryLevel !== undefined ? Math.round(p.attributes.batteryLevel) : null
  }
}

async function latestPosition (deviceId) {
  const positions = await api(`/positions?deviceId=${deviceId}`)
  return positions[0] ? simplify(positions[0]) : null
}

async function positionHistory (deviceId, from, to) {
  const positions = await api(`/positions?deviceId=${deviceId}&from=${from.toISOString()}&to=${to.toISOString()}`)
  return positions.map(p => ({ lat: p.latitude, lon: p.longitude, time: p.fixTime }))
}

// Removes the tracker from Traccar (with its position history); no-op when it isn't there
async function removeDevice (uniqueId) {
  const device = await findDevice(uniqueId)
  if (device) {
    await api(`/devices/${device.id}`, { method: 'DELETE' })
  }
  return !!device
}

module.exports = { TraccarUnavailable, findDevice, ensureDevice, removeDevice, latestPosition, positionHistory }
