const { MongoClient } = require('mongodb')

const uri = process.env.MONGODB_URI
const dbName = process.env.MONGODB_DB || 'petWatcher'

// Indexes for the fields the API filters / sorts by
const INDEXES = {
  users: [[{ login: 1 }, { unique: true }]],
  pets: [
    [{ 'pet.userid': 1, createdAt: 1 }],
    // one GPS tracker can belong to one pet only
    [{ 'pet.gpsDeviceId': 1 }, { unique: true, partialFilterExpression: { 'pet.gpsDeviceId': { $type: 'string' } } }],
    // looked up by the public rescue-card page
    [{ 'pet.shareToken': 1 }, { unique: true, partialFilterExpression: { 'pet.shareToken': { $type: 'string' } } }]
  ],
  notes: [[{ 'note.petid': 1 }]],
  events: [[{ 'note.userid': 1, 'note.date': 1 }], [{ 'note.petid': 1 }], [{ 'note.treatmentId': 1 }]],
  treatments: [[{ 'treatment.userid': 1, 'treatment.petid': 1, 'treatment.date': -1 }]],
  weights: [[{ 'weight.petid': 1, 'weight.date': 1 }]],
  medications: [[{ 'medication.userid': 1, 'medication.petid': 1 }]],
  contacts: [[{ 'contact.userid': 1, 'contact.petids': 1 }]],
  expenses: [[{ 'expense.userid': 1, 'expense.date': -1 }]],
  photos: [[{ 'photo.petid': 1, 'photo.takenAt': -1, createdAt: -1 }], [{ 'photo.userid': 1 }]],
  medicationDoses: [
    [{ 'dose.medicationId': 1, 'dose.date': 1, 'dose.time': 1 }, { unique: true }],
    [{ 'dose.userid': 1, 'dose.date': 1 }]
  ]
}

async function ensureIndexes (db) {
  for (const [collection, indexes] of Object.entries(INDEXES)) {
    for (const [keys, options] of indexes) {
      try {
        await db.collection(collection).createIndex(keys, options)
      } catch (err) {
        // e.g. duplicate logins in old data block the unique index - the API still works without it
        console.error(`Could not create index on ${collection}:`, err.message) // eslint-disable-line no-console
      }
    }
  }
}

// One shared client per process - reused across requests (and warm serverless invocations)
let clientPromise = null

function getClient () {
  if (!uri) {
    throw new Error('MONGODB_URI is not set')
  }
  if (!clientPromise) {
    clientPromise = MongoClient.connect(uri)
      .then(async (client) => {
        await ensureIndexes(client.db(dbName))
        return client
      })
      .catch((err) => {
        // allow a retry on the next request instead of caching the failure
        clientPromise = null
        throw err
      })
  }
  return clientPromise
}

async function getCollection (name) {
  const client = await getClient()
  return client.db(dbName).collection(name)
}

module.exports = { getClient, getCollection }
