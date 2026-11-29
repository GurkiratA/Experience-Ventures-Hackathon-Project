import { expect, type Locator, type Page, test } from '@playwright/test'

/**
 * The whole demo story on the projector stage, as the presenter runs it: open `/` to start clean
 * on beat 1, then → for each of the seven beats, in three parts, with the live taps done inside
 * the device frames and one press to switch to the screen where the action moves.
 */
test.use({ viewport: { width: 1920, height: 1080 } })

/** Set STAGE_SHOTS to a folder to save each beat's opening screen there, as the room sees it. */
const SHOTS = process.env.STAGE_SHOTS

async function shoot(page: Page, name: string) {
  if (!SHOTS) return
  // Let the screen's own opening animation finish first.
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

/**
 * The wall scales each frame with CSS `zoom`, and Playwright aims mouse clicks inside a zoomed
 * iframe at unscaled coordinates, so a real click lands on the wrong element. Tap by sending the
 * click to the element itself, once it is visible.
 */
async function tap(target: Locator) {
  await expect(target).toBeVisible()
  await target.dispatchEvent('click')
}

test('the seven beats of the demo run end to end on the projector stage, in its three parts', async ({ page }) => {
  test.setTimeout(120_000)
  const maya = page.frameLocator('iframe[title="Maya\'s phone"]')
  const sam = page.frameLocator('iframe[title="Sam\'s phone"]')
  const nurse = page.frameLocator('iframe[title="Nurse Priya\'s screen"]')
  const caption = page.locator('[data-caption]')
  const switcher = page.getByRole('group', { name: 'Screen' })
  const screenButton = (name: string) => switcher.getByRole('button', { name: new RegExp(name) })
  /** The one screen on the stage. */
  const onStage = async (name: string) => expect(switcher.getByRole('button', { pressed: true })).toHaveAccessibleName(new RegExp(`^${name}`))

  // Part 1, the mother. Opening the stage starts clean on beat 1: Maya's check-in, to its result.
  await page.goto('/')
  await expect(page).toHaveURL(/\/demo$/)
  await expect(caption).toHaveText("A few taps tell her what's normal")
  await onStage("Maya's phone")
  await expect(maya.getByRole('heading', { name: 'Hi Maya' })).toBeVisible()
  await expect(sam.getByRole('heading', { name: 'Hi Sam' })).toBeHidden()
  await shoot(page, '1-check-in')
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
  await shoot(page, '2-bleeding')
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

  // Part 2, her circle. Beat 3: two quiet days; it opens on Sam's phone. He checks on her; a dot
  // on her nurse's button shows it reached her, and one press shows it.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Two quiet days, and Sam checks on her')
  await onStage("Sam's phone")
  await shoot(page, '3-gone-quiet')
  await expect(screenButton('Nurse Priya')).not.toHaveAttribute('data-news')
  await tap(sam.getByRole('button', { name: "I've checked on her" }))
  await expect(sam.getByText('You checked on her')).toBeVisible()
  await expect(screenButton('Nurse Priya')).toHaveAttribute('data-news')
  // A press in the bar, with the mouse: the keys still work after it.
  await screenButton('Nurse Priya').click()
  await onStage('Nurse Priya')
  await expect(screenButton('Nurse Priya')).not.toHaveAttribute('data-news')
  await tap(nurse.getByRole('link', { name: /Maya R\./ }).first())
  const quiet = nurse.getByRole('region', { name: 'What happened' })
  await expect(quiet.getByRole('heading', { name: 'No check-in for 2 days' })).toBeVisible()
  await expect(quiet.getByText('Texted Sam', { exact: true })).toBeVisible()
  await expect(quiet.getByText('Sam checked on her', { exact: true })).toBeVisible()
  const quietStep = nurse.getByRole('region', { name: 'Next step' })
  await expect(quietStep.getByRole('button').first()).toHaveText('Call her')
  await expect(quietStep.getByRole('button', { name: /^Ask Sam.* to check on her$/ })).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveCount(0)

  // Beat 4: low mood four days running; it opens on her nurse, who sees why on her list and asks
  // Sam to check on her. The text reaches his phone: a dot on his button, then S shows it.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse asks Sam to check on her')
  await onStage('Nurse Priya')
  await expect(nurse.getByRole('link', { name: /Maya R\./ }).first()).toContainText('Low mood 4 days')
  await shoot(page, '4-low-mood')
  const lowStep = nurse.getByRole('region', { name: 'Next step' })
  await tap(lowStep.getByRole('button', { name: 'Ask Sam to check on her' }))
  await expect(lowStep).toContainText('To Sam')
  await tap(lowStep.getByRole('button', { name: 'Send' }))
  await expect(lowStep).toContainText('Texted Sam')
  await expect(screenButton("Sam's phone")).toHaveAttribute('data-news')
  await page.keyboard.press('s')
  await onStage("Sam's phone")
  await expect(sam.getByText('Maya could use a check-in today.')).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveText('Back to the slides')

  // Part 3, her nurse. Beat 5: Maya is first under "Needs you now"; her photo against the card and her live answers
  // from beats 1 and 2 came back after her circle's beats.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse sees who needs her first')
  await onStage('Nurse Priya')
  await shoot(page, '5-who-first')
  const needsYou = nurse.getByRole('region', { name: /Needs you now/ })
  const mayaRow = needsYou.getByRole('link', { name: /Maya R\./ })
  await expect(mayaRow).toBeVisible()
  await tap(mayaRow)
  await expect(nurse.getByRole('region', { name: 'Right now' })).toContainText('Bleeding: Needs you')
  const herDays = nurse.getByRole('region', { name: 'Her days' })
  await expect(herDays.getByRole('img', { name: /^Her photo of a clot beside the bleeding card/ })).toBeVisible()
  await expect(herDays.getByText('Longest width about 63 mm', { exact: true })).toBeVisible()
  await expect(herDays.getByRole('list', { name: 'Her answers' })).toContainText('Feeling: Low or worried')

  // Beat 6: it opens on Maya's phone. She asks her nurse a question; her nurse's button gets a dot,
  // a press on it shows her screen, she replies in the one reply box, and a press on Maya's button
  // shows the reply. (After typing, a letter key would go into the text box, so the presenter clicks.)
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her question reaches her own nurse')
  await onStage("Maya's phone")
  await shoot(page, '6-ask')
  await maya.getByRole('textbox', { name: 'Your message' }).fill('Is it normal to feel dizzy when I stand up?')
  await tap(maya.getByRole('button', { name: 'Send' }))
  await expect(screenButton('Nurse Priya')).toHaveAttribute('data-news')
  await screenButton('Nurse Priya').click()
  await onStage('Nurse Priya')
  await expect(nurse.getByRole('region', { name: 'What happened' })).toContainText('Is it normal to feel dizzy when I stand up?')
  await tap(nurse.getByRole('button', { name: 'Message her' }))
  await expect(nurse.getByRole('textbox')).toHaveCount(1)
  const reply = nurse.getByRole('textbox', { name: 'Reply to Maya' })
  await expect(reply).toBeFocused()
  await reply.fill('Sit down slowly and drink water. I will call you today.')
  await tap(nurse.getByRole('region', { name: 'Messages' }).getByRole('button', { name: 'Send' }))
  await expect(nurse.getByRole('region', { name: 'Next step' })).toContainText('Messaged her')
  await expect(screenButton("Maya's phone")).toHaveAttribute('data-news')
  await screenButton("Maya's phone").click()
  await onStage("Maya's phone")
  await expect(maya.getByText('Sit down slowly and drink water. I will call you today.')).toBeVisible()

  // Beat 7: her nurse sets up a mother and finishes on "Ready"; then back to the slides for feasibility.
  await page.keyboard.press('ArrowRight')
  await expect(caption).toHaveText('Her nurse sets her up in a minute')
  await onStage('Nurse Priya')
  await shoot(page, '7-set-up')
  await nurse.getByRole('textbox', { name: 'Her name' }).fill('Ana P.')
  await tap(nurse.getByText('C-section', { exact: true }))
  await nurse.getByRole('textbox', { name: 'Name', exact: true }).fill('Leo')
  await nurse.getByRole('textbox', { name: 'Phone' }).fill('555-0123')
  await tap(nurse.getByRole('button', { name: 'Add her' }))
  await expect(nurse.getByRole('heading', { name: 'Ana is ready' })).toBeVisible()
  await expect(page.locator('[data-cue="slides"]')).toHaveText('Back to the slides')
})
