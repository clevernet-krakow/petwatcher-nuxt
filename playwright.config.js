// Minimal config for the per-stage migration smoke checks (docs/migracja-nuxt4.md).
// Uses the system's Google Chrome instead of Playwright's bundled Chromium, which
// this machine's old Ubuntu 20.04 isn't supported by.
export default {
  testDir: './tests/e2e',
  timeout: 15000,
  use: {
    baseURL: 'http://localhost:3002',
    channel: undefined,
    launchOptions: {
      executablePath: '/usr/bin/google-chrome'
    }
  }
}
