// Local Traccar GPS server for development (https://www.traccar.org, open source).
//
//   npm run traccar          - downloads Traccar into .traccar/ on first run, writes the config,
//                              starts the server and creates the service account from .env
//
// Web panel: http://localhost:8082 (only on this computer)
// Trackers / the GPS simulator send positions with the OsmAnd protocol to port 5055
// (open on the local network, so a phone with the "Traccar Client" app can act as a tracker).
/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')
const { execSync, spawn } = require('child_process')
const { request } = require('../api/http')

const VERSION = '6.16.0'
const ROOT = path.join(__dirname, '..', '.traccar')
const APP = path.join(ROOT, 'app')
const WEB_PORT = 8082
const OSMAND_PORT = 5055

function loadEnv () {
  const envFile = path.join(__dirname, '..', '.env')
  const env = {}
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf-8').split('\n')) {
      const m = /^([A-Z_]+)=(.*)$/.exec(line.trim())
      if (m) {
        env[m[1]] = m[2].replace(/^["']|["']$/g, '')
      }
    }
  }
  return { ...env, ...process.env }
}

// The Linux release is a self-extracting installer (makeself) that wants root and installs
// to /opt; we only need its files, so the gzip payload is extracted into .traccar/app.
function install () {
  const download = path.join(ROOT, 'download')
  fs.mkdirSync(download, { recursive: true })
  const zip = path.join(download, 'traccar.zip')
  const run = path.join(download, 'traccar.run')
  if (!fs.existsSync(run)) {
    console.log(`downloading Traccar ${VERSION}...`)
    execSync(`curl -sSL -o "${zip}" https://github.com/traccar/traccar/releases/download/v${VERSION}/traccar-linux-64-${VERSION}.zip`, { stdio: 'inherit' })
    execSync(`unzip -o -q "${zip}" traccar.run -d "${download}"`, { stdio: 'inherit' })
    fs.unlinkSync(zip)
  }
  const header = fs.readFileSync(run).subarray(0, 20000).toString('latin1')
  const skip = Number(/^skip="?(\d+)/m.exec(header)[1])
  fs.mkdirSync(APP, { recursive: true })
  execSync(`tail -n +${skip + 1} "${run}" | tar -xz -C "${APP}"`, { stdio: 'inherit', shell: '/bin/bash' })
  console.log(`Traccar extracted to ${APP}`)
}

function writeConfig () {
  fs.writeFileSync(path.join(APP, 'conf', 'traccar.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE properties SYSTEM 'http://java.sun.com/dtd/properties.dtd'>
<!-- written by scripts/traccar.js - changes here are overwritten on start -->
<properties>
    <entry key='database.driver'>org.h2.Driver</entry>
    <entry key='database.url'>jdbc:h2:./data/database</entry>
    <entry key='database.user'>sa</entry>
    <entry key='database.password' />

    <entry key='web.address'>127.0.0.1</entry>
    <entry key='web.port'>${WEB_PORT}</entry>

    <!-- only the protocol we use, instead of opening ports for all ~200 supported ones -->
    <entry key='protocols.enable'>osmand</entry>
    <entry key='osmand.port'>${OSMAND_PORT}</entry>

    <entry key='logger.console'>false</entry>
</properties>
`)
}

async function waitForServer (url) {
  for (let i = 0; i < 90; i++) {
    try {
      const res = await request(`${url}/api/server`)
      if (res.status === 200) {
        return res.data
      }
    } catch (e) {
      // not up yet
    }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('Traccar did not start')
}

// First user registered on a fresh Traccar becomes its administrator - that's the
// service account Petwatcher uses (TRACCAR_USER / TRACCAR_PASSWORD in .env).
async function ensureServiceAccount (url, email, password) {
  const auth = 'Basic ' + Buffer.from(`${email}:${password}`).toString('base64')
  const check = await request(`${url}/api/devices`, { headers: { Authorization: auth } })
  if (check.status === 200) {
    return
  }
  const res = await request(`${url}/api/users`, { method: 'POST', body: { name: 'Petwatcher', email, password } })
  if (res.status !== 200) {
    throw new Error(`could not create the Traccar account ${email}: ${res.status} ${JSON.stringify(res.data)}`)
  }
  console.log(`created Traccar account ${email}`)
}

async function main () {
  const env = loadEnv()
  const { TRACCAR_USER: user, TRACCAR_PASSWORD: password } = env
  if (!user || !password) {
    throw new Error('set TRACCAR_USER and TRACCAR_PASSWORD in .env (see .env.example)')
  }
  if (!fs.existsSync(path.join(APP, 'tracker-server.jar'))) {
    install()
  }
  writeConfig()

  const server = spawn(path.join(APP, 'jre', 'bin', 'java'), ['-jar', 'tracker-server.jar', 'conf/traccar.xml'], {
    cwd: APP,
    stdio: 'inherit'
  })
  const stop = () => server.kill('SIGTERM')
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  server.on('exit', code => process.exit(code || 0))

  const url = `http://localhost:${WEB_PORT}`
  const info = await waitForServer(url)
  await ensureServiceAccount(url, user, password)
  console.log(`Traccar ${info.version} running: panel ${url}, OsmAnd trackers on port ${OSMAND_PORT}`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
