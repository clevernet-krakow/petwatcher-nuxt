const express = require('express')
const { ObjectId } = require('mongodb')
const { getCollection } = require('../db')
const traccar = require('../traccar')
const { asyncHandler } = require('../utils')
const router = express.Router()

// Live location of pets with a GPS tracker (pet.gpsDeviceId), read from Traccar.
// Only the owner's pets are looked up, so nobody can query a tracker that isn't theirs.

const MAX_HISTORY_HOURS = 7 * 24
const MAX_TRAIL_POINTS = 2000 // a tracker reporting every few seconds gives tens of thousands per day

// keeps every n-th point (and always the last one) so the trail stays light for the map
function thin (points) {
  if (points.length <= MAX_TRAIL_POINTS) {
    return points
  }
  const step = Math.ceil(points.length / MAX_TRAIL_POINTS)
  const result = points.filter((p, i) => i % step === 0)
  if (result[result.length - 1] !== points[points.length - 1]) {
    result.push(points[points.length - 1])
  }
  return result
}

async function trackedPets (userId, petid) {
  const filter = { 'pet.userid': userId, 'pet.gpsDeviceId': { $type: 'string', $gt: '' } }
  if (petid) {
    if (!ObjectId.isValid(petid)) {
      return []
    }
    filter._id = new ObjectId(petid)
  }
  const pets = await getCollection('pets')
  return pets.find(filter, { projection: { 'pet.petname': 1, 'pet.gpsDeviceId': 1 } }).toArray()
}

// device status + last position of one pet's tracker
async function locate (pet) {
  const device = await traccar.ensureDevice(pet.pet.gpsDeviceId, pet.pet.petname)
  return {
    petid: String(pet._id),
    petname: pet.pet.petname,
    deviceId: pet.pet.gpsDeviceId,
    status: device.status, // online / offline / unknown
    lastUpdate: device.lastUpdate,
    position: device.positionId ? await traccar.latestPosition(device.id) : null
  }
}

function handleTraccar (fn) {
  return asyncHandler(async (req, res, next) => {
    try {
      await fn(req, res, next)
    } catch (e) {
      if (e instanceof traccar.TraccarUnavailable) {
        console.error(e.message) // eslint-disable-line no-console
        return res.status(503).json({ error: 'GPS tracking is unavailable' })
      }
      throw e
    }
  })
}

// all tracked pets of the user (map page)
router.get('/', handleTraccar(async (req, res) => {
  const pets = await trackedPets(req.userId)
  res.send(await Promise.all(pets.map(locate)))
}))

// one pet
router.get('/:petid', handleTraccar(async (req, res) => {
  const [pet] = await trackedPets(req.userId, req.params.petid)
  if (!pet) {
    return res.sendStatus(404)
  }
  res.send(await locate(pet))
}))

// trail of the last ?hours= (default 6)
router.get('/:petid/history', handleTraccar(async (req, res) => {
  const [pet] = await trackedPets(req.userId, req.params.petid)
  if (!pet) {
    return res.sendStatus(404)
  }
  const hours = Math.min(Math.max(Number(req.query.hours) || 6, 1), MAX_HISTORY_HOURS)
  const device = await traccar.findDevice(pet.pet.gpsDeviceId)
  if (!device) {
    return res.send([])
  }
  const to = new Date()
  const from = new Date(to.getTime() - hours * 3600 * 1000)
  res.send(thin(await traccar.positionHistory(device.id, from, to)))
}))

module.exports = router
