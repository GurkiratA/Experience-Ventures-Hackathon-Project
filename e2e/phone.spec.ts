import { fileURLToPath } from 'node:url'
import { devices, expect, test } from '@playwright/test'

/**
 * The photo on a real phone (`npm run phone`): two browsers on the phone-mode dev server, one the
 * presenter's laptop, one the phone. The phone opens the phone entry, sends a bleeding report with
 * its photo, and the laptop's nurse screen shows it. Runs in the `phone` project (playwright.config.ts).
 */
const CLOT_PHOTO = fileURLToPath(new URL('../public/scan-samples/clot-egg.jpg', import.meta.url))

test('a photo sent from the phone shows on the laptop’s nurse screen', async ({ browser, request }) => {
  test.setTimeout(60_000)

  // The laptop: the nurse screen, and the phone link panel.
  const laptop = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const nurse = await laptop.newPage()
  await nurse.goto('/nurse')
  await expect(nurse.getByRole('heading', { name: 'Who needs you first' })).toBeVisible()
  // The laptop has given the relay its demo.
  await expect.poll(async () => ((await (await request.get('/__phone-link/info')).json()) as { rev: number }).rev).toBeGreaterThan(0)

  const panel = await laptop.newPage()
  await panel.goto('/demo/phone')
  await expect(panel.getByRole('img', { name: 'QR code for the phone’s address' })).toBeVisible()
  await expect(panel.getByRole('status')).toHaveText(/No phone yet\. Not connecting\? Put the laptop on the phone’s hotspot\./)

  // The phone: the one address opens Maya's bleeding check at the photo step.
  const phoneContext = await browser.newContext({ ...devices['Pixel 7'] })
  const phone = await phoneContext.newPage()
  await phone.goto('/phone')
  await expect(phone).toHaveURL(/\/mother\/bleeding$/)
  await expect(phone.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible()
  await expect(phone.getByRole('button', { name: /^Sample photo/ }).first()).toBeHidden()
  await expect(panel.getByRole('status')).toHaveText('Phone connected')

  // Her photo through the camera button (a plain file input), measured on the phone.
  await phone.locator('input[type="file"]').first().setInputFiles(CLOT_PHOTO)
  await expect(phone.getByRole('heading', { name: /^Clot: (bigger than|about the size of) an egg$/ })).toBeVisible({ timeout: 20_000 })
  // The choice is a visually hidden radio inside a big label: tap the label, as she would.
  await phone.getByText('Send with photo', { exact: true }).click()
  await expect(phone.getByRole('radio', { name: 'Send with photo' })).toBeChecked()
  await phone.getByRole('button', { name: 'Looks right' }).click()
  await phone.getByRole('button', { name: /Neither/ }).click()
  await expect(phone).toHaveURL(/\/mother\/result\//)

  // On the laptop: Maya needs her nurse now, with the photo she sent.
  const mayaRow = nurse.getByRole('region', { name: /Needs you now/ }).getByRole('link', { name: /Maya R\./ })
  await expect(mayaRow).toBeVisible({ timeout: 5_000 })
  await mayaRow.click()
  const happened = nurse.getByRole('region', { name: 'What happened' })
  await expect(happened.getByRole('img', { name: /^Her photo of a clot beside the bleeding card/ })).toBeVisible()

  // After the result, home is her home.
  await phone.getByRole('button', { name: 'Home' }).or(phone.getByRole('link', { name: 'Home' })).first().click()
  await expect(phone).toHaveURL(/\/mother$/)

  await phoneContext.close()
  await laptop.close()
})
