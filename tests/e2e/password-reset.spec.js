// E-mail transakcyjny (reset hasła) smoke check - ported from master (3267eac).
// The real reset token only ever leaves the server inside the e-mail - Playwright can't read
// it (no SMTP configured on the throwaway instance either), so this covers the UI/API surface
// reachable without it. The token-consumption logic itself (single use, 1h expiry, password
// actually changed, old sessions and old password rejected afterwards) was verified manually
// end-to-end against a running dev:fake instance - see docs/migracja-nuxt4.md, sekcja "E-mail
// transakcyjny".
// Run against a throwaway instance only: `npm run dev:fake -- --port 3002` in one terminal,
// then `npx playwright test` in another. Never point this at port 3001 / .data/mongo.
import { test, expect } from '@playwright/test'

test('"Zapomniałeś hasła?" prowadzi do formularza, wysyłka pokazuje ten sam komunikat niezależnie od loginu', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Zapomniałeś hasła?' }).click()
  await expect(page).toHaveURL(/forgot-password/)
  await expect(page).toHaveTitle(/Reset hasła/)

  await page.getByLabel('Login lub e-mail').fill('nie-ma-takiego-loginu')
  await page.getByRole('button', { name: 'Wyślij link' }).click()
  await expect(page.getByText('Jeśli konto istnieje, wysłaliśmy maila')).toBeVisible()

  await page.getByRole('link', { name: 'Wróć do logowania' }).click()
  await expect(page).toHaveURL('/')
})

test('/reset-password bez tokenu (np. nieprawidłowy link) pokazuje błąd zamiast formularza', async ({ page }) => {
  await page.goto('/reset-password')
  await expect(page).toHaveTitle(/Ustaw nowe hasło/)
  await expect(page.getByText('Brak tokenu resetu hasła')).toBeVisible()
})

test('API: reset z nieznanym/wygasłym tokenem i za krótkim hasłem zwraca błędy, nie 500', async ({ request }) => {
  const badToken = await request.post('/api/auth/reset-password', { data: { token: 'nieistniejacy', password: 'cosdobrego123' } })
  expect(badToken.status()).toBe(400)
  expect((await badToken.json()).error).toContain('nieprawidłowy')

  const shortPassword = await request.post('/api/auth/reset-password', { data: { token: 'cokolwiek', password: 'abc' } })
  expect(shortPassword.status()).toBe(400)

  const noToken = await request.post('/api/auth/reset-password', { data: { password: 'cosdobrego123' } })
  expect(noToken.status()).toBe(400)
})
