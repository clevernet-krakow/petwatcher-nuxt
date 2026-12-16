// Etap 2 (Pulpit) smoke check - docs/migracja-nuxt4.md, kolumna "Sprawdzenie na końcu".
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

test('dodanie zwierzaka, plakietka, usunięcie (z potwierdzeniem)', async ({ page }) => {
  await login(page)

  await page.getByRole('button', { name: 'Dodaj zwierzaka' }).click()
  await expect(page.getByText('Nowy zwierzak')).toBeVisible()
  const petName = `TestPies-${Date.now()}`
  await page.getByLabel('Imię').fill(petName)
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click()

  const card = page.locator('.pet-card', { hasText: petName })
  await expect(card).toBeVisible()

  // usunięcie - przycisk z ikoną kosza na karcie, potem potwierdzenie w dialogu
  await card.getByTitle('Usuń zwierzaka').click()
  await page.getByRole('button', { name: 'Usuń', exact: true }).click()
  await expect(page.getByText(`Usunięto ${petName}`)).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('kalendarz: dodanie wydarzenia widoczne na liście i w widżecie Najbliższe', async ({ page }) => {
  await login(page)

  const eventText = `Test wydarzenie ${Date.now()}`
  await page.getByPlaceholder('Co się wydarzy?').fill(eventText)
  await page.getByRole('button', { name: 'Zapisz wydarzenie' }).click()

  await expect(page.getByText(eventText).first()).toBeVisible()
  await expect(page.getByText(eventText)).toHaveCount(2) // widżet "Najbliższe" + lista w kalendarzu
})
