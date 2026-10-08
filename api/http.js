const http = require('http')
const https = require('https')

// Minimal JSON HTTP client (Node 16 has no global fetch without a flag).
// Resolves { status, data } - data is parsed JSON when the response is JSON.
function request (url, { method = 'GET', headers = {}, body, timeout = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url)
    const payload = body === undefined ? null : JSON.stringify(body)
    const req = (target.protocol === 'https:' ? https : http).request(target, {
      method,
      timeout,
      headers: {
        Accept: 'application/json',
        ...(payload && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
        ...headers
      }
    }, (res) => {
      let text = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { text += chunk })
      res.on('end', () => {
        let data = text
        if ((res.headers['content-type'] || '').includes('json') && text) {
          try { data = JSON.parse(text) } catch (e) { /* keep text */ }
        }
        resolve({ status: res.statusCode, data })
      })
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
    if (payload) {
      req.write(payload)
    }
    req.end()
  })
}

module.exports = { request }
