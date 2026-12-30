import { expect, test } from '@playwright/test'

test('a signed-out visitor opening a loan link sees the sign-in form', async ({ page }) => {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 401, json: { error: { code: 'UNAUTHENTICATED' } } }),
  )
  await page.goto('/loans')
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  await expect(page.getByLabel('Téléphone ou e-mail')).toBeEditable()
  await expect(page.getByLabel('Mot de passe', { exact: true })).toBeEditable()
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible()
})
