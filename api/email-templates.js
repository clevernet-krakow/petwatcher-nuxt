const fs = require('fs')
const path = require('path')
const mjml2html = require('mjml')

const cache = new Map()

// Compiles a .mjml template to HTML once, then caches the result (placeholders
// stay as plain {{...}} text through the compile, so they survive in the output).
async function compiledTemplate (name) {
  if (!cache.has(name)) {
    const source = fs.readFileSync(path.join(__dirname, 'email-templates', `${name}.mjml`), 'utf8')
    const { html, errors } = await mjml2html(source)
    if (errors.length) {
      throw new Error(`MJML template "${name}" failed to compile: ${errors.map(e => e.message).join(', ')}`)
    }
    cache.set(name, html)
  }
  return cache.get(name)
}

async function render (name, vars = {}) {
  let html = await compiledTemplate(name)
  for (const [key, value] of Object.entries(vars)) {
    html = html.split(`{{${key}}}`).join(String(value))
  }
  return html
}

module.exports = { render }
