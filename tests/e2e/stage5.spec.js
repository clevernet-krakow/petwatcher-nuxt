// Etap 5 (wydatki, konto, karta zdrowia) smoke check - docs/migracja-nuxt4.md, kolumna "Sprawdzenie na końcu".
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

test('wydatki: dodanie wpisu widoczne w liście, wykresie i sumach', async ({ page }) => {
  await login(page)
  await page.goto('/expenses')

  await page.getByRole('button', { name: 'Dodaj wydatek' }).click()
  await page.getByLabel('Kwota').fill('42.50')
  await page.getByLabel('Opis').fill('Test etap 5')
  await page.getByRole('button', { name: 'Zapisz' }).click()
  await expect(page.getByText('Test etap 5').first()).toBeVisible()
  await expect(page.getByText('42,50 zł').first()).toBeVisible()

  // category donut + legend for the month show the new entry
  await expect(page.locator('.category-row').first()).toBeVisible()

  // "Wszystkie wydatki" card (ExpensesTotals) picks it up too
  await expect(page.getByText('Wszystkie wydatki')).toBeVisible()
  await expect(page.getByText(/wpis(y|ów)?/).first()).toBeVisible()
})

test('wydatki: filtr miesięcy nie wywala błędu i przełącza widok', async ({ page }) => {
  await login(page)
  await page.goto('/expenses')
  await page.getByRole('button', { name: 'Poprzedni miesiąc' }).click()
  await expect(page.locator('.v-alert--variant-flat, .v-alert[type="error"]')).toHaveCount(0)
})

test('konto: zmiana avatara', async ({ page }) => {
  await login(page)
  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'Twoje konto' })).toBeVisible()

  await page.getByText('Emoji', { exact: true }).first().click()
  // pick an option that isn't already the saved one, so the form is guaranteed to be dirty
  // (re-running this test against data a previous run already saved would otherwise leave
  // "Zapisz avatar" disabled - nothing would have changed)
  await page.locator('.avatar-grid .avatar-option:not(.selected)').first().click()
  await page.getByRole('button', { name: 'Zapisz avatar' }).click()
  await expect(page.getByText('Zapisano avatar')).toBeVisible()
})

test('karta zdrowia: podgląd wydruku pokazuje dane zwierzaka', async ({ page }) => {
  await login(page)
  await openFirstPet(page)
  await page.getByRole('link', { name: 'Karta zdrowia' }).click()
  await expect(page).toHaveURL(/\/health-card\/.+/)
  await expect(page.getByText('Karta zdrowia')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Drukuj / zapisz PDF' })).toBeVisible()
  await expect(page.getByText('Wygenerowano')).toBeVisible()
})
