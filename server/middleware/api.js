import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fromNodeMiddleware } from 'h3'

// Load api/index.js (an untouched, plain CommonJS Express app) with Node's own
// require instead of importing it as an ES module. Nitro's production bundler
// (rollup) otherwise re-wraps the CJS packages it requires (express, mongodb, ...)
// for ESM interop, and that wrapping breaks express's "module.exports = a callable
// function" shape - it stops being callable. Node's native require has no such issue,
// and this is exactly how the dev server already loads it.
// api/ itself isn't part of the Nitro build output, so resolve it from the project
// root (process.cwd(), where `npm start` / Render run the server from), not from
// this file's own (bundled, relocated) path.
const require = createRequire(join(process.cwd(), 'package.json'))
const apiApp = require(join(process.cwd(), 'api/index.js'))

// Bridges the existing Express app (api/index.js, untouched) into Nitro.
// Nuxt 2's serverMiddleware used to mount it at /api and strip that prefix before
// the Express app ever saw the request - replicate that here, so none of its routes change.
export default fromNodeMiddleware((req, res, next) => {
  if (!req.url || !req.url.startsWith('/api')) {
    return next()
  }
  req.url = req.url.slice(4) || '/'
  apiApp(req, res, next)
})
