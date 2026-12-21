import { expect, test, type Browser, type Page } from '@playwright/test'

const PASSWORD = process.env.DEMO_PASSWORD ?? 'vision-demo-2026'
const PHONE = { boss: '+243970000001', admin: '+243970000002', aline: '+243970000003', patrick: '+243970000004', esther: '+243970000005' }

async function signIn(browser: Browser, who: keyof typeof PHONE): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/')
  await page.getByLabel('Téléphone ou e-mail').fill(PHONE[who])
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.locator('main h1')).toBeVisible()
  return page
}
const plain = (text: string | null) => (text ?? '').replace(/[\u202f\u00a0]/g, ' ')
const unique = () => `E2E${Date.now()}`

test('a partner announces a payment, the admin confirms it, the balance follows', async ({ browser }) => {
  const aline = await signIn(browser, 'aline')
  const balance = aline.locator('main .bg-emerald-deep .money').first()
  const before = plain(await balance.textContent())
  await aline.getByRole('button', { name: 'Cotiser' }).click()
  await aline.getByLabel('Montant (USD)').fill('12,34')
  await aline.getByRole('radio', { name: 'Mobile money' }).check()
  const ref = unique()
  await aline.getByLabel('Référence du paiement').fill(ref)
  await aline.getByRole('button', { name: 'Continuer' }).click()
  await aline.getByRole('button', { name: 'Annoncer le paiement' }).click()
  await expect(aline.getByText('Paiement annoncé', { exact: true })).toBeVisible()
  await aline.getByRole('button', { name: 'Terminer' }).click()
  expect(plain(await balance.textContent())).toBe(before)

  const admin = await signIn(browser, 'admin')
  await admin.goto('/requests')
  await admin.getByRole('listitem').filter({ hasText: ref }).getByRole('button', { name: 'Argent reçu' }).click()
  await admin.getByRole('dialog').getByRole('button', { name: 'Argent reçu' }).click()
  await expect(admin.getByText('Opération confirmée')).toBeVisible()
  const download = admin.waitForEvent('download')
  await admin.getByRole('button', { name: 'Télécharger le reçu' }).click()
  expect((await download).suggestedFilename()).toMatch(/^CT-\d{4}-\d{6}\.pdf$/)

  await aline.reload()
  await expect(balance).toBeVisible()
  expect(plain(await balance.textContent())).not.toBe(before)
})

test('a lost answer is checked with the server and never recorded twice', async ({ browser }) => {
  const admin = await signIn(browser, 'admin')
  await admin.getByRole('link', { name: /Esther Kabeya/ }).click()
  await admin.getByRole('button', { name: 'Recevoir une cotisation' }).click()
  await admin.getByLabel('Montant (USD)').fill('7.77')
  await admin.getByRole('button', { name: 'Continuer' }).click()
  let sent = 0
  await admin.route('**/api/v1/collect/payments', async (route) => {
    sent++
    await route.fetch() // the server receives and records it…
    await route.abort('connectionreset') // …but the answer never arrives
  })
  await admin.getByRole('button', { name: 'Argent reçu' }).click()
  await expect(admin.getByText('Vérification auprès du serveur')).toBeVisible()
  await expect(admin.getByText('Opération confirmée')).toBeVisible({ timeout: 15_000 })
  expect(sent).toBe(1)
})

test('money operations are blocked without a connection', async ({ browser }) => {
  const admin = await signIn(browser, 'admin')
  await admin.getByRole('link', { name: /Esther Kabeya/ }).click()
  await admin.getByRole('button', { name: 'Recevoir une cotisation' }).click()
  await admin.getByLabel('Montant (USD)').fill('5')
  await admin.getByRole('button', { name: 'Continuer' }).click()
  await admin.context().setOffline(true)
  await expect(admin.getByRole('button', { name: 'Argent reçu' })).toBeDisabled()
})

test('a partner reads the whole cost before asking for a loan, then follows it', async ({ browser }) => {
  const admin = await signIn(browser, 'admin')
  // Esther already has a request in progress, so a new one is explained and refused by the server.
  const esther = await signIn(browser, 'esther')
  await esther.goto('/loans/new')
  await esther.getByLabel('Montant (USD)').fill('1000')
  await expect(esther.getByText('1 050,00 $').first()).toBeVisible()
  await expect(esther.getByText('Vous ne pouvez pas demander ce prêt')).toBeVisible()
  await expect(esther.getByRole('button', { name: 'Continuer' })).toBeDisabled()

  await admin.goto('/loans')
  await admin.getByRole('link', { name: /Esther Kabeya/ }).click()
  await admin.getByRole('button', { name: 'Refuser' }).click()
  await admin.getByLabel('Motif').fill('Dossier incomplet')
  await admin.getByRole('dialog').getByRole('button', { name: 'Refuser' }).click()
  await expect(admin.getByText('C’est fait')).toBeVisible()

  await esther.reload()
  await esther.getByLabel('Montant (USD)').fill('800')
  await esther.getByRole('slider').fill('4')
  const go = esther.getByRole('button', { name: 'Continuer' })
  await expect(esther.getByText('850,00 $').first()).toBeVisible()
  await expect(go).toBeDisabled()
  await esther.getByRole('checkbox').check()
  await go.click()
  await esther.getByRole('button', { name: 'Envoyer la demande' }).click()
  await expect(esther.getByText('Demande envoyée')).toBeVisible()
  await esther.goto('/activity')
  await expect(esther.getByText(/est refusée\s: Dossier incomplet/)).toBeVisible()
})

test('an admin approves and pays out a loan, the superadmin checks the books, the partner sees it', async ({ browser }) => {
  const desk = await signIn(browser, 'admin')
  await desk.goto('/loans')
  await desk.getByRole('link', { name: /Esther Kabeya/ }).first().click()
  await desk.getByRole('button', { name: 'Accorder le prêt' }).click()
  await desk.getByRole('dialog').getByRole('button', { name: 'Accorder le prêt' }).click()
  await expect(desk.getByText('Prêt accordé')).toBeVisible()
  await desk.getByRole('button', { name: 'Terminer' }).click()
  await desk.getByRole('button', { name: 'Confirmer le versement' }).click()
  await desk.getByRole('button', { name: 'Continuer' }).click()
  await desk.getByRole('dialog').getByRole('button', { name: 'Confirmer le versement' }).click()
  await expect(desk.getByText('Prêt versé')).toBeVisible()
  const boss = await signIn(browser, 'boss')
  await boss.goto('/control')
  await boss.getByRole('button', { name: 'Vérifier maintenant' }).click()
  await expect(boss.getByText('Tous les soldes concordent')).toBeVisible()

  const esther = await signIn(browser, 'esther')
  await expect(esther.locator('main')).toContainText('820,00')

  // A repayment shows its split before and after, then reaches the story, the overview and the report.
  const admin = await signIn(browser, 'admin')
  await admin.getByRole('link', { name: /Esther Kabeya/ }).click()
  await admin.getByRole('button', { name: 'Recevoir un remboursement' }).click()
  await admin.getByLabel('Montant (USD)').fill('220')
  await admin.getByRole('button', { name: 'Continuer' }).click()
  await expect(admin.getByRole('dialog')).toContainText(/Intérêts\s*20,00/)
  await expect(admin.getByRole('dialog')).toContainText(/Reste à payer après\s*600,00/)
  await admin.getByRole('button', { name: 'Argent reçu' }).click()
  await expect(admin.getByText('Opération confirmée')).toBeVisible()
  await esther.goto('/activity')
  await expect(esther.getByText(/20,00\s\$ d’intérêts et 200,00\s\$ de capital. Il reste 600,00/)).toBeVisible()
  await boss.goto('/reports')
  await expect(boss.getByText(/Prêts versés/).first()).toBeVisible()
  const csv = boss.waitForEvent('download')
  await boss.getByRole('button', { name: /CSV/ }).click()
  expect((await csv).suggestedFilename()).toMatch(/\.csv$/)
  await boss.goto('/control')
  await boss.getByRole('button', { name: 'Vérifier maintenant' }).click()
  await expect(boss.getByText('Tous les soldes concordent')).toBeVisible()
})

test('after signing out, nothing from the previous account remains', async ({ browser }) => {
  const page = await signIn(browser, 'patrick')
  await expect(page.getByText('Bonjour Patrick')).toBeVisible()
  await page.goto('/profile')
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('Patrick')
})

test('one broken section does not take the others down', async ({ browser }) => {
  const page = await signIn(browser, 'aline')
  await page.route('**/api/v1/partner/timeline*', (route) => route.fulfill({ status: 500, json: { error: { code: 'INTERNAL_ERROR' } } }))
  await page.reload()
  await expect(page.getByText('Impossible de charger ces informations')).toBeVisible()
  await expect(page.getByText('Mon épargne')).toBeVisible()
  await page.getByRole('link', { name: 'Prêts' }).click()
  await expect(page.getByRole('heading', { name: 'Mes prêts' })).toBeVisible()
})

test('each role stays in its own area, in both languages', async ({ browser }) => {
  const page = await signIn(browser, 'patrick')
  await page.goto('/control')
  await expect(page.getByText('Bonjour Patrick')).toBeVisible()
  await page.goto('/profile')
  await page.getByRole('radio', { name: 'English' }).check()
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
  await page.getByRole('radio', { name: 'Français' }).check()
})

test('a superadmin has a personal space next to management', async ({ browser }) => {
  const boss = await signIn(browser, 'boss')
  await boss.getByRole('link', { name: 'Mon espace' }).first().click()
  await expect(boss).toHaveURL(/\/me$/)
  await boss.goto('/me/loans')
  await expect(boss.locator('main h1')).toBeVisible()
  await boss.getByRole('link', { name: 'Gestion' }).first().click()
  await expect(boss).toHaveURL(/\/$/)
})
