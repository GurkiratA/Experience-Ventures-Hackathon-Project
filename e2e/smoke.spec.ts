import { expect, test } from '@playwright/test'

test('opening the app goes straight to the stage on beat 1, with the plain views one press away', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  await expect(page).toHaveURL(/\/demo$/)
  await expect(page.getByRole('navigation', { name: 'Story beats' }).locator('[aria-current="step"]')).toHaveText(/Check-in$/)
  await page.getByRole('button', { name: 'Views' }).click()
  for (const path of ['/mother', '/circle', '/nurse']) {
    await expect(page.locator(`a[href="${path}"]`)).toBeVisible()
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

test('the stage shows one screen, and all three side by side on A', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/demo')
  await expect(page.locator('iframe')).toHaveCount(3)
  await expect(page.locator('iframe:visible')).toHaveCount(1)
  await page.keyboard.press('a')
  await expect(page.locator('iframe:visible')).toHaveCount(3)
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
