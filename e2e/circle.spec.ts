import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 } })

test("two missed check-ins: the presenter moves the day and Sam's phone gets a text live", async ({ context }) => {
  const presenter = await context.newPage()
  const sam = await context.newPage()
  await presenter.goto('/')
  await sam.goto('/circle')
  const thread = sam.getByRole('log')
  await expect(thread).toContainText('added you to her circle')
  await expect(thread).not.toContainText("hasn't checked in")

  await presenter.getByRole('button', { name: 'Next day' }).click()
  await presenter.getByRole('button', { name: 'Next day' }).click()
  await expect(thread).toContainText("Maya hasn't checked in for 2 days. Could you look in on her today?")
})

test("her choice on her phone changes what Sam's phone shows", async ({ context }) => {
  const mother = await context.newPage()
  const sam = await context.newPage()
  await mother.goto('/mother/circle')
  await sam.goto('/circle/help')
  await expect(sam.getByText("Maya hasn't checked in yet today.")).toBeVisible()

  await mother.getByRole('link', { name: /Sam/ }).click()
  await mother.getByRole('link', { name: /Sam sees if I checked in/ }).click()
  await mother.getByRole('button', { name: /No/ }).click()
  await expect(mother.getByRole('status')).toContainText('Saved. Sam sees if I checked in: off.')
  await expect(sam.getByText(/checked in/)).toHaveCount(0)
})

test('a helper marks a task done', async ({ page }) => {
  await page.goto('/circle')
  await page.keyboard.press('p')
  await page.getByRole('button', { name: 'Nurse asks Sam to help' }).click()
  await page.getByRole('link', { name: 'Open task' }).click()
  await page.getByRole('button', { name: "I'll do it" }).click()
  await page.getByRole('button', { name: 'Mark done' }).click()
  await expect(page.getByText('Done. Thank you.')).toBeVisible()
})
