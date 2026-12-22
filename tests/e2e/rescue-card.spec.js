// Karta ratunkowa (QR/NFC) smoke check - ported from master (4b58e7c).
// Run against a throwaway instance only: `npm run dev:fake -- --port 3002` in one terminal,
// then `npx playwright test` in another. Never point this at port 3001 / .data/mongo.
import { test, expect } from '@playwright/test'

async function login (page, login = 'anna', password = 'anna123') {
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Login' }).fill(login)
  await page.getByRole('textbox', { name: 'Hasło' }).fill(password)
  await page.getByRole('button', { name: 'Zaloguj' }).click()
  await expect(page).toHaveURL(/\/main/)
}

async function openFirstPet (page) {
  await page.locator('.pet-card').first().click()
  await expect(page).toHaveURL(/\/pets\/.+/)
}

test('karta ratunkowa: link + QR na stronie zwierzaka, tryb "Zgubiony" odsłania dane medyczne na publicznej karcie', async ({ page }) => {
  // heavier than the other smoke tests (opens 3 extra pages) - the default 15s budget
  // (playwright.config.js) can run out under parallel workers before the cleanup "finally" runs
  test.setTimeout(30000)
  await login(page)
  await openFirstPet(page)

  await page.getByRole('button', { name: 'Karta ratunkowa' }).click()
  await expect(page.getByText('Publiczna strona (bez logowania)')).toBeVisible()

  const shareUrl = await page.getByRole('textbox', { name: 'Link do karty' }).inputValue()
  expect(shareUrl).toMatch(/\/pet\/.+/)
  await expect(page.locator('img[alt="Kod QR"]')).toBeVisible()

  // normal mode: public card shows only basic facts, no medical section
  // (new page = a fresh SPA load, slower under parallel workers - same generous
  // timeout as stage3's own cross-view checks)
  const publicPage = await page.context().newPage()
  await publicPage.goto(shareUrl)
  await expect(publicPage.getByText('Karta zwierzaka')).toBeVisible({ timeout: 10000 })
  await expect(publicPage.getByText('ZAGINĄŁ')).not.toBeVisible()
  await expect(publicPage.getByText('Ważne informacje medyczne')).not.toBeVisible()
  await publicPage.close()

  // switch to "missing" - unlocks allergies/medications/chip/vet. try/finally so a failed
  // assertion below still switches it back off - otherwise it would stay "missing" for anna's
  // pet (shared seed data) and break this same test's next run.
  await page.getByLabel(/Zwierzak zaginął/).click()
  await expect(page.getByText('Tryb "Zgubiony" włączony')).toBeVisible()
  try {
    const missingPage = await page.context().newPage()
    await missingPage.goto(shareUrl)
    await expect(missingPage.getByText('ZAGINĄŁ')).toBeVisible({ timeout: 10000 })
    await expect(missingPage.getByText('Ważne informacje medyczne')).toBeVisible()
    await expect(missingPage.getByText('Numer chipa:')).toBeVisible()
    await missingPage.close()

    // printable tag page - QR + pet name, reachable from the dialog
    const [tagPage] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('link', { name: 'Drukuj zawieszkę' }).click()
    ])
    await expect(tagPage.locator('img[alt="Kod QR"]')).toBeVisible()
    await tagPage.close()
  } finally {
    // switch back off, so the test is re-runnable
    await page.getByLabel(/Zwierzak zaginął/).click()
    await expect(page.getByText('Tryb "Zgubiony" wyłączony')).toBeVisible()
  }
})
