// Starts an in-memory MongoDB seeded with api/seed/fake-data.json, then runs `nuxt` against it.
// Usage: npm run dev:fake  (data is lost when the process stops; test logins: anna/anna123, tomek/tomek123)
/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const bcrypt = require('bcryptjs')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { MongoClient, BSON } = require('mongodb')

const DB_NAME = 'petWatcher'

async function main () {
  const mongod = await MongoMemoryServer.create()
  const uri = mongod.getUri(DB_NAME)

  const seedFile = path.join(__dirname, '..', 'api', 'seed', 'fake-data.json')
  const data = BSON.EJSON.parse(fs.readFileSync(seedFile, 'utf-8'))

  // seed file keeps readable passwords - store them hashed, like real registrations
  for (const user of data.users || []) {
    user.password = await bcrypt.hash(user.password, 10)
  }

  const client = await MongoClient.connect(uri)
  for (const [collection, docs] of Object.entries(data)) {
    if (docs.length) {
      await client.db(DB_NAME).collection(collection).insertMany(docs)
    }
    console.log(`seeded ${collection}: ${docs.length}`)
  }
  await client.close()

  console.log(`fake MongoDB running at ${uri}`)

  // env set here takes precedence over .env (Nuxt only fills in missing keys)
  const nuxt = spawn('npx', ['nuxt', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, MONGODB_URI: uri }
  })

  const shutdown = async (code) => {
    await mongod.stop()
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
