import { fileURLToPath } from 'node:url'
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

/**
 * The presenter's real photos (src/scan/testing/real): a real pad with ketchup beside the
 * printed card. Uploaded like a photo from the camera, so they go through the browser's
 * decoding and measuring as on her phone.
 */
const realPhoto = (name: string) => fileURLToPath(new URL(`../src/scan/testing/real/${name}`, import.meta.url))

test('a real pad on carpet, close to a cut-off, still shows its own result to keep or change', async ({ page }) => {
  await page.goto('/mother/bleeding')
  await page.getByLabel('Take a photo', { exact: true }).setInputFiles(realPhoto('pad-ketchup-carpet.png'))
  // About 16% stained, close to the light/medium cut-off: the measured picture, naming the one across it.
  await expect(page.getByRole('heading', { name: 'Pad: light' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Close to medium')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Change' })).toBeVisible()
  await page.getByRole('button', { name: 'Looks right' }).click()
  await expect(page.getByRole('heading', { name: 'When did you put this pad on?' })).toBeVisible()
})

test('a real pad on a white table still asks her to choose the pad picture by hand', async ({ page }) => {
  await page.goto('/mother/bleeding')
  await page.getByLabel('Take a photo', { exact: true }).setInputFiles(realPhoto('pad-ketchup-white-table.png'))
  await expect(page.getByRole('heading', { name: 'Choose the pad picture by hand' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Looks right' })).not.toBeVisible()
})
