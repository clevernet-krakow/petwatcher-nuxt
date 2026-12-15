import { fromNodeMiddleware } from 'h3'
import apiApp from '~~/api/index.js'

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
