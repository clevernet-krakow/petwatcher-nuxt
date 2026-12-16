// Etap 3 (Strona zwierzaka - zdrowie) smoke check - docs/migracja-nuxt4.md, kolumna "Sprawdzenie na końcu".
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

test('zakładki w URL (?tab=) i zabiegi z przypomnieniem w kalendarzu', async ({ page }) => {
  await login(page)
  await openFirstPet(page)

  await page.getByRole('tab', { name: 'Zdrowie' }).click()
  await expect(page).toHaveURL(/[?&]tab=zdrowie/)

  await page.getByRole('button', { name: 'Dodaj wpis' }).click()
  await expect(page.getByText('Nowy wpis')).toBeVisible()
  const today = new Date().toISOString().slice(0, 10)
  const name = `Test szczepienie ${Date.now()}`
  await page.getByLabel('Nazwa').fill(name)
  await page.getByLabel('Data podania').fill(today)
  await page.getByRole('button', { name: '+ 1 mies.' }).click()
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click()
  await expect(page.getByText(name)).toBeVisible()

  // reminder shows up in the calendar tab for this pet
  await page.getByRole('tab', { name: 'Kalendarz' }).click()
  await expect(page).toHaveURL(/[?&]tab=kalendarz/)
  await expect(page.getByText(name).last()).toBeVisible({ timeout: 10000 })

  // ...and in the "Przegląd" widget too
  await page.getByRole('tab', { name: 'Przegląd' }).click()
  await expect(page).toHaveURL(/\/pets\/[^?]+$/)
  await expect(page.getByText(name).first()).toBeVisible()
})

test('leki: dawki dziś, waga z wykresem, notatki z Cofnij', async ({ page }) => {
  await login(page)
  await openFirstPet(page)
  await page.getByRole('tab', { name: 'Zdrowie' }).click()

  // medication
  await page.getByRole('button', { name: 'Dodaj lek' }).click()
  await expect(page.getByText('Nowy lek')).toBeVisible()
  const medName = `TestLek${Date.now()}`
  await page.getByLabel('Nazwa leku').fill(medName)
  const today = new Date().toISOString().slice(0, 10)
  await page.getByLabel('Od').fill(today)
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click()
  await expect(page.getByText(medName, { exact: true })).toBeVisible()
  await expect(page.getByText('Do podania dzisiaj').last()).toBeVisible() // today's dose list appeared

  // weight
  await page.getByLabel('Data').fill(today)
  await page.getByLabel('Waga').fill('12.5')
  await page.getByRole('button', { name: 'Dodaj pomiar' }).click()
  await expect(page.getByText('12,5 kg').first()).toBeVisible()
  await expect(page.locator('svg.weight-chart')).toBeVisible()

  // notes with undo
  await page.getByRole('tab', { name: 'Notatki' }).click()
  const noteText = `Testowa notatka ${Date.now()}`
  await page.getByLabel(/Nowa notatka/).fill(noteText)
  await page.getByRole('button', { name: 'Dodaj notatkę' }).click()
  await expect(page.getByText(noteText).last()).toBeVisible()
  await page.getByTitle('Usuń notatkę').first().click()
  await expect(page.getByText('Cofnij')).toBeVisible()
  await page.getByRole('button', { name: 'Cofnij' }).click()
  await expect(page.getByText(noteText).last()).toBeVisible()
})
