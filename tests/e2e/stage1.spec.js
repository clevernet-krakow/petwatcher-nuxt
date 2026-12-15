// Etap 1 (Szkielet) smoke check - docs/migracja-nuxt4.md, kolumna "Sprawdzenie na końcu".
// Run against a throwaway instance only: `npm run dev:fake -- --port 3002` in one terminal,
// then `npx playwright test` in another. Never point this at port 3001 / .data/mongo.
import { test, expect } from '@playwright/test'

test('/api/health odpowiada ok', async ({ request }) => {
  const res = await request.get('/api/health')
  expect(res.ok()).toBeTruthy()
  expect(await res.json()).toEqual({ ok: true })
})

test('logowanie, pasek, menu konta, przełącznik motywu, wylogowanie', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Login' }).fill('anna')
  await page.getByRole('textbox', { name: 'Hasło' }).fill('anna123')
  await page.getByRole('button', { name: 'Zaloguj' }).click()

  // pasek aplikacji na stronie głównej
  await expect(page).toHaveURL(/\/main/)
  await expect(page.getByRole('link', { name: 'Petwatcher' })).toBeVisible()

  // menu konta -> przełącznik motywu
  await page.getByTitle('Konto').click()
  await expect(page.getByText('Ciemny motyw')).toBeVisible()
  await page.getByText('Ciemny motyw').click()
  await expect(page.locator('.v-application')).toHaveClass(/v-theme--dark/)

  // wylogowanie
  await page.getByTitle('Konto').click()
  await page.getByText('Wyloguj').click()
  await expect(page).toHaveURL('/')
})

test('dolna nawigacja na telefonie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Login' }).fill('anna')
  await page.getByRole('textbox', { name: 'Hasło' }).fill('anna123')
  await page.getByRole('button', { name: 'Zaloguj' }).click()
  await expect(page).toHaveURL(/\/main/)

  const bottomNav = page.locator('.v-bottom-navigation')
  await expect(bottomNav).toBeVisible()
  await expect(bottomNav.getByText('Mapa')).toBeVisible()
})
