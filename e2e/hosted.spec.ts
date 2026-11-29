import { fileURLToPath } from 'node:url'
import { devices, expect, type Page, test } from '@playwright/test'

/**
 * The copy put online (`vite build --mode hosted`), served with the same relay handler Vercel runs
 * (api/relay.ts, rooms in memory here). Two browsers: the presenter's laptop and a phone that knows
 * only the address in the QR code. Runs in the `hosted` project (playwright.config.ts).
 */
const CLOT_PHOTO = fileURLToPath(new URL('../public/scan-samples/clot-egg.jpg', import.meta.url))

/** Photographs the clot through the camera button, sends it with the photo, and lands on the result. */
async function sendClotWithPhoto(phone: Page) {
  await phone.locator('input[type="file"]').first().setInputFiles(CLOT_PHOTO)
  await expect(phone.getByRole('heading', { name: /^Clot: (bigger than|about the size of) an egg$/ })).toBeVisible({ timeout: 20_000 })
  await phone.getByText('Send with photo', { exact: true }).click()
  await expect(phone.getByRole('radio', { name: 'Send with photo' })).toBeChecked()
  await phone.getByRole('button', { name: 'Looks right' }).click()
  await phone.getByRole('button', { name: /Neither/ }).click()
  await expect(phone).toHaveURL(/\/mother\/result\//)
}

/** The address under the QR code, as the phone's camera would read it. */
async function qrAddress(panel: ReturnType<Page['getByRole']>): Promise<string> {
  const text = (await panel.getByText(/\/phone\?room=/).textContent()) ?? ''
  const address = /(\S+\/phone\?room=[\w-]{22})/.exec(text)?.[1]
  if (!address) throw new Error(`no phone address under the QR code: "${text}"`)
  return `http://${address}`
}

test('on the stage: a phone that scans the code joins, sends its photo to the nurse screen, and follows the laptop', async ({ browser }) => {
  test.setTimeout(90_000)
  const laptop = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  const stage = await laptop.newPage()
  const maya = stage.frameLocator('iframe[title="Maya\'s phone"]')
  const nurse = stage.frameLocator('iframe[title="Nurse Priya\'s screen"]')
  await stage.goto('/')
  await expect(stage).toHaveURL(/\/demo$/)
  await expect(maya.getByRole('heading', { name: 'Hi Maya' })).toBeVisible({ timeout: 15_000 })

  // Beat 2, then the Phone control: the code carries this site's address and the demo's room.
  await stage.keyboard.press('ArrowRight')
  await expect(maya.getByRole('button', { name: 'Sample photo: large clot beside the card' })).toBeVisible()
  const phoneButton = stage.getByRole('button', { name: 'Phone', exact: true })
  await phoneButton.click()
  const panel = stage.getByRole('region', { name: 'Take the photo on your phone' })
  await expect(panel.getByRole('img', { name: 'QR code for the phone’s address' })).toBeVisible()
  await expect(panel.getByRole('status')).toHaveText('No phone yet. Wi-Fi or mobile data both work.')
  const address = await qrAddress(panel)
  expect(address).toMatch(/^http:\/\/localhost:\d+\/phone\?room=[\w-]{22}$/)

  // The phone: a separate browser that knows only the address in the code.
  const phoneContext = await browser.newContext({ ...devices['Pixel 7'] })
  const phone = await phoneContext.newPage()
  await phone.goto(address)
  await expect(phone).toHaveURL(/\/mother\/bleeding$/)
  await expect(phone.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible()
  await expect(phone.getByRole('status').filter({ hasText: 'Not connected to the demo' })).toHaveCount(0, { timeout: 5_000 })
  await expect(panel.getByRole('status')).toHaveText('Phone connected', { timeout: 5_000 })
  await phoneButton.click()
  await expect(maya.getByRole('status').filter({ hasText: 'On the phone' })).toBeVisible()
  // The samples stay one click away.
  await expect(maya.getByRole('button', { name: 'Use a sample photo' })).toBeVisible()

  // She sends it from the phone; within about two seconds her nurse sees it with the photo.
  await sendClotWithPhoto(phone)
  await stage.keyboard.press('n')
  const mayaRow = nurse.getByRole('region', { name: /Needs you now/ }).getByRole('link', { name: /Maya R\./ })
  await expect(mayaRow).toBeVisible({ timeout: 5_000 })
  await mayaRow.dispatchEvent('click')
  await expect(nurse.getByRole('region', { name: 'Her days' }).getByRole('img', { name: /^Her photo of a clot beside the bleeding card/ })).toBeVisible()

  // The laptop stays in charge: restarting beat 2 puts the phone back on the photo step.
  await stage.keyboard.press('2')
  await expect(phone.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible({ timeout: 5_000 })

  await phoneContext.close()
  await laptop.close()
})

test('a phone with no room in its address keeps its own check and says it is not connected', async ({ browser }) => {
  const phoneContext = await browser.newContext({ ...devices['Pixel 7'] })
  const phone = await phoneContext.newPage()
  await phone.goto('/phone')
  await expect(phone.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible()
  await expect(phone.getByRole('status').filter({ hasText: 'Not connected to the demo' })).toBeVisible()
  await phoneContext.close()
})

test('deep links open on the built copy', async ({ page }) => {
  for (const [path, heading] of [
    ['/nurse', 'Who needs you first'],
    ['/mother', 'Hi Maya'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  }
})
