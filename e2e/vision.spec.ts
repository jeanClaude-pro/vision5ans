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
  const boss = await signIn(browser, 'boss')
  // Esther already has a request in progress, so a new one is explained and refused by the server.
  const esther = await signIn(browser, 'esther')
  await esther.goto('/loans/new')
  await esther.getByLabel('Montant (USD)').fill('1000')
  await expect(esther.getByText('Au retrait, vous payez')).toBeVisible()
  await expect(esther.locator('main').getByText('25,00 $', { exact: true }).first()).toBeVisible()
  await expect(esther.getByText('Vous ne pouvez pas demander ce prêt')).toBeVisible()
  await expect(esther.getByRole('button', { name: 'Continuer' })).toBeDisabled()

  await boss.goto('/loans')
  await boss.locator('section').filter({ hasText: 'À traiter' }).getByRole('link', { name: /Esther Kabeya/ }).click()
  await boss.getByRole('button', { name: 'Refuser' }).click()
  await boss.getByLabel('Motif').fill('Dossier incomplet')
  await boss.getByRole('dialog').getByRole('button', { name: 'Refuser' }).click()
  await expect(boss.getByText('C’est fait')).toBeVisible()

  await esther.reload()
  await esther.getByLabel('Montant (USD)').fill('800')
  await esther.getByRole('slider').fill('4')
  const go = esther.getByRole('button', { name: 'Continuer' })
  await expect(esther.locator('main').getByText('20,00 $', { exact: true }).first()).toBeVisible()
  await expect(go).toBeDisabled()
  await esther.getByRole('checkbox').check()
  await go.click()
  await esther.getByRole('button', { name: 'Envoyer la demande' }).click()
  await expect(esther.getByText('Demande envoyée')).toBeVisible()
  await esther.goto('/activity')
  await expect(esther.getByText(/est refusée\s: Dossier incomplet/)).toBeVisible()
})

test('the superadmin approves, the admin receives the one-time interest and hands the loan over, everyone sees it', async ({ browser }) => {
  const boss = await signIn(browser, 'boss')
  await boss.goto('/loans')
  await boss.locator('section').filter({ hasText: 'À traiter' }).getByRole('link', { name: /Esther Kabeya/ }).click()
  await expect(boss.getByText('Cette demande respecte toutes les règles')).toBeVisible()
  await boss.getByRole('button', { name: 'Accorder le prêt' }).click()
  await boss.getByRole('dialog').getByRole('button', { name: 'Accorder le prêt' }).click()
  await expect(boss.getByText('Prêt accordé', { exact: true })).toBeVisible()
  await boss.getByRole('button', { name: 'Terminer' }).click()
  await expect(boss.getByRole('button', { name: 'Remettre le prêt' })).toHaveCount(0)

  const admin = await signIn(browser, 'admin')
  await admin.goto('/loans')
  await admin.locator('section').filter({ hasText: 'Prêts à remettre' }).getByRole('link', { name: /Esther Kabeya/ }).click()
  await expect(admin.getByRole('button', { name: 'Accorder le prêt' })).toHaveCount(0)
  await admin.getByRole('button', { name: 'Confirmer la remise' }).click()
  const go = admin.getByRole('dialog').getByRole('button', { name: 'Continuer' })
  await expect(go).toBeDisabled()
  await admin.getByRole('checkbox', { name: /J’ai reçu 20,00/ }).check()
  await expect(go).toBeDisabled()
  await admin.getByRole('checkbox', { name: /J’ai vérifié l’identité/ }).check()
  await go.click()
  await admin.getByRole('dialog').getByRole('button', { name: 'Confirmer la remise' }).click()
  await expect(admin.getByText('Prêt remis', { exact: true })).toBeVisible()
  const receipt = admin.waitForEvent('download')
  await admin.getByRole('button', { name: 'Reçu de l’intérêt' }).click()
  expect((await receipt).suggestedFilename()).toMatch(/^IN-\d{4}-\d{6}\.pdf$/)

  const esther = await signIn(browser, 'esther')
  // She owes what she received. The interest is already paid and nothing more is added.
  await expect(esther.locator('main')).toContainText('800,00')

  await admin.goto('/')
  await admin.locator('a[href^="/collect/"]').filter({ hasText: 'Esther Kabeya' }).click()
  await admin.getByRole('button', { name: 'Recevoir un remboursement' }).click()
  await admin.getByLabel('Montant (USD)').fill('200')
  await admin.getByRole('button', { name: 'Continuer' }).click()
  await expect(admin.getByRole('dialog')).toContainText(/Reste à payer après\s*600,00/)
  await admin.getByRole('button', { name: 'Argent reçu' }).click()
  await expect(admin.getByText('Opération confirmée')).toBeVisible()
  await esther.goto('/activity')
  await expect(esther.getByText(/remboursement de 200,00\s\$ est confirmé. Il reste 600,00/)).toBeVisible()
  await esther.goto('/fiche?tab=loans')
  await expect(esther.getByText('Remboursé en partie').first()).toBeVisible()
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
  await page.getByRole('link', { name: 'Prêts', exact: true }).click()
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

test('a member reads and downloads their own record, and nobody else\'s', async ({ browser }) => {
  const patrick = await signIn(browser, 'patrick')
  await patrick.goto('/fiche')
  await expect(patrick.getByRole('heading', { name: 'Ma fiche' })).toBeVisible()
  await expect(patrick.getByText('Les totaux correspondent au grand livre')).toBeVisible()
  await patrick.getByRole('radio', { name: 'Cotisations' }).click()
  await expect(patrick.getByText('Avant l’app').first()).toBeVisible()
  await patrick.getByRole('radio', { name: 'Relevé' }).click()
  await expect(patrick.getByRole('heading', { name: 'Relevé financier' })).toBeVisible()
  await patrick.getByRole('button', { name: 'Télécharger', exact: true }).click()
  const file = patrick.waitForEvent('download')
  await patrick.getByRole('button', { name: 'Fiche complète en PDF' }).click()
  expect((await file).suggestedFilename()).toMatch(/^fiche-VP-\d{4}\.pdf$/)

  const admin = await signIn(browser, 'admin')
  await admin.locator('a[href^="/collect/"]').filter({ hasText: 'Aline Mwamba' }).click()
  await admin.getByRole('link', { name: 'Voir la fiche' }).click()
  await expect(admin.getByRole('heading', { name: 'Aline Mwamba' })).toBeVisible()
  const url = new URL(admin.url()).pathname
  await patrick.goto(url)
  await expect(patrick.getByText('Bonjour Patrick')).toBeVisible() // sent back home
})

test('an admin records the past, only a superadmin approves it, and it reaches the record', async ({ browser }) => {
  const ref = unique()
  const admin = await signIn(browser, 'admin')
  await admin.goto('/history/new')
  await admin.getByLabel('Membre concerné').fill('Aline')
  await admin.getByRole('button', { name: /Aline Mwamba/ }).click()
  await admin.getByLabel('Montant').fill('33,10')
  await admin.getByLabel('Date du mouvement').fill('2024-02-11')
  await admin.getByLabel('Ancienne référence').fill(ref)
  await admin.getByLabel('Motif de la saisie').fill('Reprise du cahier')
  await admin.getByRole('button', { name: 'Vérifier avant d’envoyer' }).click()
  await expect(admin.getByText('Ce que cela changera')).toBeVisible()
  await expect(admin.getByText('Inchangée')).toBeVisible()
  await admin.getByRole('button', { name: 'Envoyer pour validation' }).click()
  await expect(admin.getByText('Personne ne valide sa propre saisie')).toBeVisible()
  await expect(admin.getByRole('button', { name: 'Valider' })).toHaveCount(0)

  const boss = await signIn(browser, 'boss')
  await boss.goto(new URL(admin.url()).pathname)
  await boss.getByRole('button', { name: 'Valider' }).click()
  await expect(boss.getByText('Validée', { exact: true })).toBeVisible()
  await boss.goto('/control')
  await boss.getByRole('button', { name: 'Vérifier maintenant' }).click()
  await expect(boss.getByText('Tous les soldes concordent')).toBeVisible()

  const aline = await signIn(browser, 'aline')
  await aline.goto('/fiche?tab=contributions')
  await aline.getByRole('main').getByRole('button').filter({ hasText: '33,10' }).click()
  await expect(aline.getByRole('dialog')).toContainText('Avant l’app')
})
