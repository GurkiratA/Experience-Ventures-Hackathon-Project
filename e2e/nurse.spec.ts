import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 1280, height: 800 } })

test('a report on her phone puts her in "Needs you now"; Call her, then Done moves her down', async ({ context }) => {
  const nurse = await context.newPage()
  await nurse.goto('/nurse')
  const now = nurse.getByRole('region', { name: /Needs you now/ })
  await expect(now).toContainText('No one right now')

  const mother = await context.newPage()
  await mother.goto('/mother/bleeding/hand')
  await mother.getByRole('button', { name: 'My pad' }).click()
  await mother.getByRole('button', { name: 'Soaked' }).click()
  await mother.getByRole('button', { name: 'Less than 1 hour' }).click()
  await mother.getByRole('button', { name: 'Neither' }).click()

  await expect(now.getByRole('link', { name: /Maya R\./ })).toContainText('Contact now·Pad soaked within an hour')
  await now.getByRole('link', { name: /Maya R\./ }).click()
  await nurse.getByRole('button', { name: 'Call her' }).click()
  await nurse.getByRole('button', { name: 'Done' }).click()
  await expect(nurse.getByRole('region', { name: 'Next step' })).toContainText('Called her · Nurse Priya')
  await expect(now).toContainText('No one right now')
  await expect(
    nurse
      .getByRole('region', { name: /Look today/ })
      .getByRole('listitem')
      .last(),
  ).toContainText('Maya R.')
})

test('ask your nurse: her message reaches the nurse live, and the reply reaches her phone', async ({ context }) => {
  const mother = await context.newPage()
  const nurse = await context.newPage()
  await mother.setViewportSize({ width: 390, height: 844 })
  await mother.goto('/mother/ask')
  await nurse.goto('/nurse')

  await mother.getByRole('textbox', { name: 'Your message' }).fill('I feel dizzy when I stand up.')
  await mother.getByRole('button', { name: 'Send' }).click()

  const row = nurse.getByRole('region', { name: /Look today/ }).getByRole('link', { name: /Maya R\./ })
  await expect(row).toContainText('Asked you a question')
  await row.click()
  const messages = nurse.getByRole('region', { name: 'Messages' })
  await expect(messages).toContainText('I feel dizzy when I stand up.')
  await messages.getByRole('button', { name: "I'll call you shortly." }).click()
  await messages.getByRole('button', { name: 'Send' }).click()
  await expect(mother.getByRole('log')).toContainText("I'll call you shortly.")
})

test('set up a mother in under a minute, then open her phone from her link', async ({ page, context }) => {
  await page.goto('/nurse')
  await page.getByRole('link', { name: 'Add a mother' }).click()
  await page.getByRole('textbox', { name: 'Her name' }).fill('Ana P.')
  await page.getByText('C-section', { exact: true }).click()
  await page.getByRole('button', { name: 'Mood' }).click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Leo')
  await page.getByRole('textbox', { name: 'Phone' }).fill('555-0123')
  await page.getByRole('button', { name: 'Add her' }).click()

  await expect(page.getByRole('heading', { name: 'Ana is ready' })).toBeVisible()
  await expect(page.locator('#nurse-list')).toContainText('Ana P.')
  await expect(page.getByText('Nothing to install.')).toBeVisible()
  const link = await page.getByRole('link', { name: /Her link/ }).getAttribute('href')
  expect(link).toMatch(/^\/m\/[a-z0-9]+$/)
  await expect(page.getByRole('img', { name: "QR code that opens Ana's phone view" })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Card handed over' }).check()
  await expect(page.getByRole('checkbox', { name: 'Card handed over' })).toBeChecked()

  const phone = await context.newPage()
  await phone.setViewportSize({ width: 390, height: 844 })
  await phone.goto(link!)
  await expect(phone).toHaveURL(/\/mother\?mother=mother-[a-z0-9]+$/)
  await expect(phone.getByRole('heading', { level: 1 })).toContainText('Ana')

  await page.getByRole('link', { name: 'Done' }).click()
  const circle = page.getByRole('region', { name: 'Her circle' })
  await expect(circle).toContainText('Leo')
  await expect(circle).toContainText('No nurse texts')
  await expect(page.getByRole('button', { name: 'Nudge her circle' })).toHaveCount(0)
})
