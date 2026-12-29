const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email'

// Brevo's HTTP API (port 443) instead of SMTP: Render's free web services block all
// outbound traffic to SMTP ports (25/465/587), so SMTP can never work there, regardless
// of how correctly SMTP_HOST/PORT/USER/PASS are set - see
// https://render.com/articles/can-i-send-email-over-smtp-from-render
async function sendMail ({ to, subject, html, text, replyTo }) {
  const { BREVO_API_KEY, MAIL_FROM, MAIL_FROM_NAME } = process.env
  if (!BREVO_API_KEY || !MAIL_FROM) {
    throw new Error('BREVO_API_KEY / MAIL_FROM are not set')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  let res
  try {
    res = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'content-type': 'application/json',
        accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { email: MAIL_FROM, name: MAIL_FROM_NAME || 'Petwatcher' },
        to: [{ email: to }],
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject,
        htmlContent: html,
        textContent: text
      }),
      signal: controller.signal
    })
  } finally {
    clearTimeout(timeout)
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Brevo API error ${res.status}: ${body}`)
  }
}

module.exports = { sendMail }
