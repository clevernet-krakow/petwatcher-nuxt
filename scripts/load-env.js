const fs = require('fs')
const path = require('path')

// .env values for the dev scripts (Nuxt loads .env itself, plain node scripts don't);
// variables already set in the environment win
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

module.exports = { loadEnv }
