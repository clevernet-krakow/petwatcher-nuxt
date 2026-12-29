const nodemailer = require('nodemailer')

let transporter = null

// Lazily built once: throws at send time (not at require time) when SMTP env vars are missing,
// so the app still boots fine without mail configured (e.g. local dev without a .env entry).
function getTransporter () {
  if (transporter) {
    return transporter
  }
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error('SMTP_HOST / SMTP_USER / SMTP_PASS are not set')
  }
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    // Fail fast instead of hanging the whole request if the SMTP host is
    // unreachable from the current network (seen on Render's free plan).
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000
  })
  return transporter
}

async function sendMail ({ to, subject, html, text, replyTo }) {
  const address = process.env.MAIL_FROM || process.env.SMTP_USER
  const name = process.env.MAIL_FROM_NAME || 'Petwatcher'
  await getTransporter().sendMail({ from: `${name} <${address}>`, to, subject, html, text, replyTo })
}

module.exports = { sendMail }
