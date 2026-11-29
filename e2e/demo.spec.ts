import { expect, type Locator, test } from '@playwright/test'

/**
 * The whole demo story on the projector wall, as the presenter runs it: R twice to start clean,
 * then → for each of the seven beats, in three parts, with the live taps done inside the three device frames.
 */
test.use({ viewport: { width: 1920, height: 1080 } })

/**
 * The wall scales each frame with CSS `zoom`, and Playwright aims mouse clicks inside a zoomed
 * iframe at unscaled coordinates, so a real click lands on the wrong element. Tap by sending the
 * click to the element itself, once it is visible.
 */
async function tap(target: Locator) {
  await expect(target).toBeVisible()
  await target.dispatchEvent('click')
}

test('the seven beats of the demo run end to end on the projector wall, in its three parts', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/demo')
  const maya = page.frameLocator('iframe[title="Maya\'s phone"]')
  const sam = page.frameLocator('iframe[title="Sam\'s phone"]')
  const nurse = page.frameLocator('iframe[title="Nurse Priya\'s screen"]')
  const caption = page.locator('header p[aria-live]')
  await expect(maya.getByRole('heading', { name: 'Hi Maya' })).toBeVisible()

  // Start clean.
  await page.keyboard.press('r')
  await page.keyboard.press('r')

  // Part 1, the mother. Beat 1: Maya's check-in, to its result.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText("A few taps tell her what's normal")
  await tap(maya.getByRole('link', { name: 'Start' }))
  for (const answer of ['Low or worried', 'Getting lighter', 'No', 'Looks fine', 'No', 'None of these']) {
    await tap(maya.getByRole('button', { name: answer, exact: true }))
  }
  await expect(maya.getByRole('heading', { name: 'Nurse Priya will look at this today' })).toBeVisible()

  await expect(page.locator('[data-cue="slides"]')).toHaveCount(0)

  // Beat 2: the large-clot photo beside the card, sent with the photo, to the result.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText("She doesn't have to judge it herself")
  await expect(maya.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeVisible()
  await tap(maya.getByRole('button', { name: 'Sample photo: large clot beside the card' }))
  await expect(maya.getByRole('heading', { name: /^Clot: (bigger than|about the size of) an egg$/ })).toBeVisible({
    timeout: 15_000,
  })
  await tap(maya.getByRole('radio', { name: 'Send with photo' }))
  await tap(maya.getByRole('button', { name: 'Looks right' }))
  await tap(maya.getByRole('button', { name: /Neither/ }))
  await expect(maya.getByRole('button', { name: /Call your care team/ }).or(maya.getByRole('link', { name: /Call your care team/ }))).toBeVisible()
  // The end of part 1: a quiet cue to go back to the slides.
  await expect(page.locator('[data-cue="slides"]')).toHaveText('Back to the slides')

  // Part 2, her circle. Beat 3: two quiet days; Sam checks on her and the nurse sees it.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Two quiet days, and Sam checks on her')
  await tap(sam.getByRole('button', { name: "I've checked on her" }))
  await expect(sam.getByText('You checked on her')).toBeVisible()
  await tap(nurse.getByRole('link', { name: /Maya R\./ }).first())
  const quiet = nurse.getByRole('region', { name: 'What happened' })
  await expect(quiet.getByRole('heading', { name: 'No check-in for 2 days' })).toBeVisible()
  await expect(quiet.getByText('Texted Sam', { exact: true })).toBeVisible()
  await expect(quiet.getByText('Sam checked on her', { exact: true })).toBeVisible()
  const quietStep = nurse.getByRole('region', { name: 'Next step' })
  await expect(quietStep.getByRole('button').first()).toHaveText('Call her')
  await expect(quietStep.getByRole('button', { name: 'Nudge her circle' })).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveCount(0)

  // Beat 4: low mood four days running; her nurse sees why on her list and nudges Sam, who gets a short text.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse asks Sam to check on her')
  await expect(nurse.getByRole('link', { name: /Maya R\./ }).first()).toContainText('Low mood 4 days')
  const lowStep = nurse.getByRole('region', { name: 'Next step' })
  await tap(lowStep.getByRole('button', { name: 'Nudge her circle' }))
  await expect(lowStep).toContainText('Sam')
  await tap(lowStep.getByRole('button', { name: 'Send' }))
  await expect(sam.getByText('Maya could use a check-in today.')).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveText('Back to the slides')

  // Part 3, her nurse. Beat 5: Maya is first under "Needs you now"; her photo against the card and her live answers
  // from beats 1 and 2 came back after her circle's beats.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse sees who needs her first')
  const needsYou = nurse.getByRole('region', { name: /Needs you now/ })
  const mayaRow = needsYou.getByRole('link', { name: /Maya R\./ })
  await expect(mayaRow).toBeVisible()
  await tap(mayaRow)
  const happened = nurse.getByRole('region', { name: 'What happened' })
  await expect(happened.getByRole('img', { name: /^Her photo of a clot beside the bleeding card/ })).toBeVisible()
  await expect(happened.getByText('Longest width about 63 mm', { exact: true })).toBeVisible()
  await expect(happened.getByRole('list', { name: 'Her answers' })).toContainText('Feeling: Low or worried')

  // Beat 6: Maya asks her nurse a question; the nurse sees it at once and replies in the one reply box.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her question reaches her own nurse')
  await maya.getByRole('textbox', { name: 'Your message' }).fill('Is it normal to feel dizzy when I stand up?')
  await tap(maya.getByRole('button', { name: 'Send' }))
  await expect(nurse.getByRole('region', { name: 'What happened' })).toContainText('Is it normal to feel dizzy when I stand up?')
  await tap(nurse.getByRole('button', { name: 'Message her' }))
  await expect(nurse.getByRole('textbox')).toHaveCount(1)
  const reply = nurse.getByRole('textbox', { name: 'Reply to Maya' })
  await expect(reply).toBeFocused()
  await reply.fill('Sit down slowly and drink water. I will call you today.')
  await tap(nurse.getByRole('region', { name: 'Messages' }).getByRole('button', { name: 'Send' }))
  await expect(nurse.getByRole('region', { name: 'Next step' })).toContainText('Messaged her')
  await expect(maya.getByText('Sit down slowly and drink water. I will call you today.')).toBeVisible()

  // Beat 7: her nurse sets up a mother and finishes on "Ready"; then back to the slides for feasibility.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse sets her up in a minute')
  await nurse.getByRole('textbox', { name: 'Her name' }).fill('Ana P.')
  await tap(nurse.getByText('C-section', { exact: true }))
  await nurse.getByRole('textbox', { name: 'Name', exact: true }).fill('Leo')
  await nurse.getByRole('textbox', { name: 'Phone' }).fill('555-0123')
  await tap(nurse.getByRole('button', { name: 'Add her' }))
  await expect(nurse.getByRole('heading', { name: 'Ana is ready' })).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveText('Back to the slides')
})
