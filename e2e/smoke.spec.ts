import { expect, test } from '@playwright/test'

test('the presenter page lists every view', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Pick a view' })).toBeVisible()
  for (const name of ["Mother's phone", 'Nurse screen', "Partner's phone", 'Projector']) {
    await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
  }
})

test('the three feature areas load', async ({ page }) => {
  await page.goto('/mother')
  await expect(page.getByRole('heading', { name: 'Hi Maya' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start' })).toBeVisible()

  await page.goto('/nurse')
  await expect(page.getByRole('heading', { name: 'Who needs you first' })).toBeVisible()
  await expect(page.getByText('Rosa D.')).toBeVisible()

  await page.goto('/circle')
  await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible()
})

test('the projector view shows all three side by side', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/demo')
  await expect(page.locator('iframe')).toHaveCount(3)
  await expect(page.frameLocator('iframe[title="Maya\'s phone"]').getByRole('heading', { name: 'Hi Maya' })).toBeVisible()
  await expect(page.frameLocator('iframe[title="Sam\'s phone"]').getByRole('heading', { name: 'Hi Sam' })).toBeVisible()
  await expect(
    page.frameLocator('iframe[title="Nurse Priya\'s screen"]').getByRole('heading', { name: 'Who needs you first' }),
  ).toBeVisible()
})

test('a check-in on the mother tab reaches the nurse tab live', async ({ context }) => {
  const mother = await context.newPage()
  const nurse = await context.newPage()
  await mother.goto('/mother/checkin')
  await nurse.goto('/nurse')
  const lookToday = nurse.getByRole('region', { name: /Look today/ })
  await expect(lookToday).not.toContainText('Maya R.')
  for (const answer of ['Low or worried', 'Getting lighter', 'No', 'Looks fine', 'No', 'None of these']) {
    await mother.getByRole('button', { name: answer, exact: true }).click()
  }
  await expect(mother.getByRole('heading', { name: 'Nurse Priya will look at this today' })).toBeVisible()
  await expect(lookToday.getByRole('listitem').filter({ hasText: 'Maya R.' })).toContainText('Not sure')
})
