// Etap 4 (strona zwierzaka - reszta + mapa) smoke check - docs/migracja-nuxt4.md, kolumna "Sprawdzenie na końcu".
// Run against a throwaway instance only: `npm run dev:fake -- --port 3002` in one terminal,
// then `npx playwright test` in another. Never point this at port 3001 / .data/mongo.
import path from 'node:path'
import { test, expect } from '@playwright/test'

const SAMPLE_IMAGE = path.resolve(process.cwd(), 'app/assets/logo.jpg')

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

test('galeria: dodanie zdjęcia i ustawienie jako główne', async ({ page }) => {
  await login(page)
  await openFirstPet(page)

  await page.getByRole('tab', { name: 'Galeria' }).click()
  await expect(page).toHaveURL(/[?&]tab=galeria/)

  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Dodaj zdjęcia' }).click()
  const fileChooser = await fileChooserPromise
  await fileChooser.setFiles(SAMPLE_IMAGE)

  const thumbs = page.locator('.thumb')
  await expect(thumbs.first()).toBeVisible({ timeout: 10000 })
  const countBefore = await thumbs.count()
  await thumbs.first().click()

  await expect(page.getByText('Bez podpisu')).toBeVisible()
  await page.getByRole('button', { name: 'Zdjęcie główne' }).click()
  await expect(page.getByText('Ustawiono jako zdjęcie główne')).toBeVisible()

  await page.getByRole('button', { name: 'Usuń', exact: true }).click()
  await expect(page.getByText('Usunąć to zdjęcie?')).toBeVisible()
  await page.getByRole('button', { name: 'Usuń', exact: true }).last().click() // confirm dialog
  await expect(page.getByText('Usunięto zdjęcie')).toBeVisible()
  await expect(thumbs).toHaveCount(countBefore - 1)
})

test('kontakty: dodanie na stronie zwierzaka, widoczny na stronie Kontakty', async ({ page }) => {
  await login(page)
  await openFirstPet(page)

  await page.getByRole('tab', { name: 'Kontakty' }).click()
  await expect(page).toHaveURL(/[?&]tab=kontakty/)

  await page.getByRole('button', { name: 'Dodaj kontakt' }).click()
  const name = `Testowy kontakt ${Date.now()}`
  await page.getByLabel('Nazwa').fill(name)
  await page.getByLabel('Telefon').fill('123456789')
  await page.getByRole('button', { name: 'Zapisz' }).click()
  await expect(page.getByText(name)).toBeVisible()

  await page.goto('/contacts')
  await expect(page.getByText(name)).toBeVisible()
})

test('mapa: strona /map bez lokalizatorów, zakładka Lokalizacja na stronie zwierzaka', async ({ page }) => {
  await login(page)
  await openFirstPet(page)
  await page.getByRole('tab', { name: 'Lokalizacja' }).click()
  await expect(page).toHaveURL(/[?&]tab=lokalizacja/)
  await expect(page.getByText('nie ma jeszcze lokalizatora GPS')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dodaj lokalizator' })).toBeVisible()

  await page.goto('/map')
  await expect(page.getByText('Żaden zwierzak nie ma jeszcze lokalizatora GPS')).toBeVisible()
})
