import { expect, test } from '@playwright/test'

/**
 * Measure from a photo, with the bundled samples (the projector has no camera).
 * The samples go through the same measuring code in the browser as a real photo.
 */
test('a sample of a soaked pad is measured, kept, and sent without the photo', async ({ page }) => {
  await page.goto('/mother/bleeding')
  await expect(page.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible()
  await page.getByRole('button', { name: 'Sample photo: soaked pad beside the card' }).click()
  await expect(page.getByRole('heading', { name: 'Pad: soaked' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Send without photo' })).toBeChecked()

  await page.getByRole('button', { name: 'Looks right' }).click()
  await expect(page.getByRole('heading', { name: 'When did you put this pad on?' })).toBeVisible()
  await page.getByRole('button', { name: /1 to 2 hours/ }).click()
  await page.getByRole('button', { name: /Neither/ }).click()
  await expect(page).toHaveURL(/\/mother\/result\//)
})

test('a sample of a large clot is measured as bigger than an egg', async ({ page }) => {
  await page.goto('/mother/bleeding')
  await page.getByRole('button', { name: 'Sample photo: large clot beside the card' }).click()
  await expect(page.getByRole('heading', { name: /^Clot: (bigger than|about the size of) an egg$/ })).toBeVisible({ timeout: 15_000 })
})
