// Starts a local MongoDB (mongodb-memory-server) and runs `nuxt` against it.
//
//   npm run dev:local      - data kept in .data/mongo between restarts; test data
//                            (api/seed/fake-data.json) is loaded only into an empty database
//   npm run dev:fake       - throwaway database, fresh test data on every start (for testing)
//
// Options (everything else is passed to nuxt, e.g. --port 3001 --hostname 0.0.0.0):
//   --db-dir <path>        keep the database files in this folder
//
// Test logins: anna/anna123, tomek/tomek123
/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const bcrypt = require('bcryptjs')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { MongoClient, BSON } = require('mongodb')

const DB_NAME = 'petWatcher'

function parseArgs (argv) {
  const args = [...argv]
  const index = args.indexOf('--db-dir')
  let dbDir = null
  if (index !== -1) {
    dbDir = path.resolve(args[index + 1])
    args.splice(index, 2)
  }
  return { dbDir, nuxtArgs: args }
}

async function seed (uri) {
  const seedFile = path.join(__dirname, '..', 'api', 'seed', 'fake-data.json')
  const data = BSON.EJSON.parse(fs.readFileSync(seedFile, 'utf-8'))

  // seed file keeps readable passwords - store them hashed, like real registrations
  for (const user of data.users || []) {
    user.password = await bcrypt.hash(user.password, 10)
  }

  const client = await MongoClient.connect(uri)
  try {
    const db = client.db(DB_NAME)
    if (await db.collection('users').countDocuments() > 0) {
      console.log('database already has data - test data not loaded')
      return
    }
    for (const [collection, docs] of Object.entries(data)) {
      if (docs.length) {
        await db.collection(collection).insertMany(docs)
      }
      console.log(`seeded ${collection}: ${docs.length}`)
    }
  } finally {
    await client.close()
  }
}

async function main () {
  const { dbDir, nuxtArgs } = parseArgs(process.argv.slice(2))
  if (dbDir) {
    fs.mkdirSync(dbDir, { recursive: true })
  }
  const mongod = await MongoMemoryServer.create(dbDir
    ? { instance: { dbPath: dbDir, storageEngine: 'wiredTiger' } }
    : {})
  const uri = mongod.getUri(DB_NAME)

  await seed(uri)
  console.log(`MongoDB running at ${uri}${dbDir ? ` (data kept in ${dbDir})` : ' (throwaway - data lost on stop)'}`)

  // env set here takes precedence over .env (Nuxt only fills in missing keys)
  // nuxi started directly (not via npx), so stop signals reach it and nothing is left running
  const nuxiBin = path.join(__dirname, '..', 'node_modules', '@nuxt', 'cli', 'bin', 'nuxi.mjs')
  const nuxt = spawn(process.execPath, [nuxiBin, 'dev', ...nuxtArgs], {
    stdio: 'inherit',
    env: { ...process.env, MONGODB_URI: uri }
  })

  const shutdown = async (code) => {
    // doCleanup: false - never delete a persistent database folder
    await mongod.stop({ doCleanup: !dbDir })
    process.exit(code)
  }
  nuxt.on('exit', code => shutdown(code || 0))
  process.on('SIGINT', () => nuxt.kill('SIGINT'))
  process.on('SIGTERM', () => nuxt.kill('SIGTERM'))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
