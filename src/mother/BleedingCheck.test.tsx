import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { AppRoutes } from '@/app/App'
import { DEMO_IDS, StoreProvider, createLocalStore, latestReportFor, type DemoStore } from '@/data'
import type { BleedingPhoto, BleedingReport } from '@/domain'
import { SCAN_SAMPLES } from '@/scan/samples'
import { scanPhoto, type PhotoScan } from '@/scan/scanPhoto'
import { ThemeProvider } from '@/ui'
import { resetSplashGateForTests } from './splashGate'

// jsdom cannot decode images, so the measuring itself is stubbed; the screens around it are real.
vi.mock('@/scan/scanPhoto', () => ({ scanPhoto: vi.fn() }))
const scan = vi.mocked(scanPhoto)

const realNow = () => new Date(2026, 10, 28, 21, 30)
const photo: BleedingPhoto = { dataUrl: 'data:image/jpeg;base64,AAAA', width: 4, height: 3, outlines: [[{ x: 1, y: 1 }]] }
const clot = (size: 'loonie' | 'egg-or-bigger', status: 'measured' | 'unsure' = 'measured', biggerThanEgg = false): PhotoScan => ({
  status,
  measure: { kind: 'clot', size, longestMm: size === 'loonie' ? 27 : 70, outlineMm: [] },
  biggerThanEgg,
  photo,
})
const pad = (fill: 'light' | 'soaked'): PhotoScan => ({ status: 'measured', measure: { kind: 'pad', fill, share: 0.9 }, biggerThanEgg: false, photo })
/** Too close to call: the measured step, naming the one across the edge, as scanPhoto gives it. */
const unsureClot: PhotoScan = { status: 'unsure', measure: { kind: 'clot', size: 'loonie', longestMm: 26, outlineMm: [], closeTo: 'grape' }, biggerThanEgg: false, photo }
const unsurePad: PhotoScan = { status: 'unsure', measure: { kind: 'pad', fill: 'light', share: 0.16, closeTo: 'medium' }, biggerThanEgg: false, photo }

function renderAt(path: string): DemoStore {
  const store = createLocalStore({ storage: localStorage, channel: null, realNow })
  render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return store
}

const tap = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const heading = (name: string | RegExp) => screen.findByRole('heading', { name }, { timeout: 3000 })
const lastReport = (store: DemoStore) => latestReportFor(store.getSnapshot(), DEMO_IDS.maya) as BleedingReport | undefined

async function takePhoto(result: PhotoScan) {
  scan.mockResolvedValueOnce(result)
  await userEvent.upload(screen.getByLabelText('Take a photo'), new File(['x'], 'photo.jpg', { type: 'image/jpeg' }))
}

beforeEach(() => {
  resetSplashGateForTests()
  sessionStorage.clear()
  scan.mockReset()
})

describe('bleeding check from a photo', () => {
  it('a measured clot, kept: right now sends it as from the photo, without the photo', async () => {
    const store = renderAt('/mother/bleeding')
    expect(screen.getByRole('img', { name: 'A pad or a clot beside the card' })).toBeInTheDocument()
    await takePhoto(clot('loonie'))
    expect(screen.getByRole('heading', { name: 'Measuring' })).toBeInTheDocument()
    expect(await heading('Clot: about the size of a loonie')).toBeInTheDocument()
    expect(screen.getByText(/Step 2 of 3/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Send without photo' })).toBeChecked()

    await tap(/Looks right/)
    expect(await heading('Any of these right now?')).toBeInTheDocument()
    await tap(/Neither/)
    expect(await heading(/will look at this/)).toBeInTheDocument()

    const report = lastReport(store)
    expect(report?.answers).toEqual({ clot: 'loonie', pad: null, rightNow: 'neither' })
    expect(report?.measurement).toEqual({
      checked: 'clot',
      origin: { clot: 'photo', rightNow: 'hand' },
      measured: { kind: 'clot', size: 'loonie', longestMm: 27, outlineMm: [] },
    })
  })

  it('"Send with photo" keeps her photo on the report', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(clot('egg-or-bigger', 'measured', true))
    expect(await heading('Clot: bigger than an egg')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Send with photo' }))
    await tap(/Looks right/)
    // The egg line is already met: the banner shows before the last tap.
    expect(await screen.findByRole('alert')).toHaveTextContent('Contact your care team now')
    await tap(/Neither/)
    expect(await screen.findByRole('alertdialog', { name: 'Contact your care team now' })).toBeInTheDocument()
    expect(lastReport(store)?.measurement?.photo).toEqual(photo)
    expect(lastReport(store)?.measurement?.origin.clot).toBe('photo')
  })

  it('Change opens the clot tiles with the measured size chosen; a different size is recorded as changed', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(clot('loonie'))
    await heading('Clot: about the size of a loonie')
    await tap(/Change/)
    expect(await heading('Which outline is the biggest clot closest to?')).toBeInTheDocument()
    expect(screen.getByText(/Step 2 of 3/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Loonie/ })).toHaveAttribute('aria-pressed', 'true')
    await tap(/Grape/)
    await tap(/Neither/)
    await heading('All good')
    expect(lastReport(store)?.answers.clot).toBe('grape')
    expect(lastReport(store)?.measurement?.origin.clot).toBe('photo-changed')
    expect(lastReport(store)?.measurement?.measured).toMatchObject({ size: 'loonie' })
  })

  it('Change, then the same size, is still from the photo', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(clot('loonie'))
    await heading('Clot: about the size of a loonie')
    await tap(/Change/)
    await tap(/Loonie/)
    await tap(/Neither/)
    await heading(/will look at this/)
    expect(lastReport(store)?.measurement?.origin.clot).toBe('photo')
  })

  it('a pad too close to call still shows its measured result, naming the picture across the cut-off', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(unsurePad)
    expect(await heading('Pad: light')).toBeInTheDocument()
    expect(screen.getByText('Close to medium')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Your photo' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Which picture looks like your pad?' })).not.toBeInTheDocument()
    await tap(/Looks right/)
    expect(await heading('When did you put this pad on?')).toBeInTheDocument()
    await tap(/1 to 2 hours/)
    await tap(/Neither/)
    await screen.findByText(/will look at this|All good/)
    expect(lastReport(store)?.answers.pad?.fill).toBe('light')
    expect(lastReport(store)?.measurement).toEqual({
      checked: 'pad',
      origin: { padFill: 'photo', timeOnPad: 'hand', rightNow: 'hand' },
      measured: { kind: 'pad', fill: 'light', share: 0.16, closeTo: 'medium' },
    })
  })

  it('a clot too close to call: Change opens the tiles with the measured size chosen; the size across the edge is recorded as changed', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(unsureClot)
    expect(await heading('Clot: about the size of a loonie')).toBeInTheDocument()
    expect(screen.getByText('Close to a grape')).toBeInTheDocument()
    await tap(/Change/)
    expect(await heading('Which outline is the biggest clot closest to?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Loonie/ })).toHaveAttribute('aria-pressed', 'true')
    await tap(/Grape/)
    await tap(/Neither/)
    await heading('All good')
    expect(lastReport(store)?.measurement).toEqual({
      checked: 'clot',
      origin: { clot: 'photo-changed', rightNow: 'hand' },
      measured: { kind: 'clot', size: 'loonie', longestMm: 26, outlineMm: [], closeTo: 'grape' },
    })
  })

  it('a clear measurement has no "Close to" line', async () => {
    renderAt('/mother/bleeding')
    await takePhoto(clot('loonie'))
    await heading('Clot: about the size of a loonie')
    expect(screen.queryByText(/^Close to/)).not.toBeInTheDocument()
  })

  it('no card in the photo: says so, then Answer by hand opens the by-hand start', async () => {
    renderAt('/mother/bleeding')
    await takePhoto({ status: 'failed', problem: 'no-card', photo })
    expect(await heading('I can’t see the card')).toBeInTheDocument()
    expect(screen.getByLabelText('Retake')).toHaveAttribute('type', 'file')
    await userEvent.click(screen.getByRole('link', { name: 'Answer by hand' }))
    expect(await heading('What do you want to check?')).toBeInTheDocument()
  })

  it('a retake after a failed photo measures again', async () => {
    renderAt('/mother/bleeding')
    await takePhoto({ status: 'failed', problem: 'cut-off', photo })
    await heading('Part of it is cut off')
    scan.mockResolvedValueOnce(pad('light'))
    await userEvent.upload(screen.getByLabelText('Retake'), new File(['x'], 'again.jpg', { type: 'image/jpeg' }))
    expect(await heading('Pad: light')).toBeInTheDocument()
  })

  it('a measured pad asks when it went on, then right now: four steps', async () => {
    const store = renderAt('/mother/bleeding')
    await takePhoto(pad('soaked'))
    expect(await heading('Pad: soaked')).toBeInTheDocument()
    expect(screen.getByText(/Step 2 of 4/)).toBeInTheDocument()
    await tap(/Looks right/)
    expect(await heading('When did you put this pad on?')).toBeInTheDocument()
    await tap(/Less than 1 hour/)
    expect(screen.getByRole('alert')).toHaveTextContent('Contact your care team now')
    await tap(/Heart racing/)
    const dialog = await screen.findByRole('alertdialog', { name: 'Call 911' })
    expect(within(dialog).getByRole('link', { name: 'Call 911' })).toHaveAttribute('href', 'tel:911')
    const report = lastReport(store)
    expect(report?.answers).toEqual({ clot: 'none', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'heart-racing' })
    expect(report?.measurement).toMatchObject({ checked: 'pad', origin: { padFill: 'photo', timeOnPad: 'hand', rightNow: 'hand' } })
    expect(report?.measurement?.photo).toBeUndefined()
  })

  it('a sample photo goes through the same measuring', async () => {
    renderAt('/mother/bleeding')
    scan.mockResolvedValueOnce(clot('loonie'))
    await userEvent.click(screen.getByRole('button', { name: SCAN_SAMPLES[1]!.label }))
    expect(await heading('Clot: about the size of a loonie')).toBeInTheDocument()
    expect(scan).toHaveBeenCalledWith(SCAN_SAMPLES[1]!.src)
  })

  it('Back while measuring stops it and stays on the photo screen', async () => {
    renderAt('/mother/bleeding')
    await takePhoto(clot('loonie'))
    await tap('Back')
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 800))
    expect(screen.getByRole('heading', { name: 'Put the card beside it. Take a photo.' })).toBeInTheDocument()
  })

  it('a photo that cannot be opened says so with a code', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    renderAt('/mother/bleeding')
    scan.mockRejectedValueOnce(new Error('bad file'))
    await userEvent.upload(screen.getByLabelText('Take a photo'), new File(['x'], 'photo.jpg', { type: 'image/jpeg' }))
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('mother.bleeding.scan')
  })
})

describe('bleeding check by hand, and reload', () => {
  it('No card? Answer by hand: the card tiles, every answer recorded as by hand', async () => {
    const store = renderAt('/mother/bleeding')
    await userEvent.click(screen.getByRole('link', { name: 'No card? Answer by hand' }))
    expect(await heading('What do you want to check?')).toBeInTheDocument()
    expect(screen.getByText(/Step 1 of 3/)).toBeInTheDocument()
    await tap(/A clot/)
    await tap(/Pea/)
    await tap(/Neither/)
    await heading('All good')
    expect(lastReport(store)?.measurement).toEqual({ checked: 'clot', origin: { clot: 'hand', rightNow: 'hand' } })
    expect(scan).not.toHaveBeenCalled()
  })

  it('a reload keeps the measured photo: the draft lives in the session', async () => {
    renderAt('/mother/bleeding')
    await takePhoto(clot('loonie'))
    await heading('Clot: about the size of a loonie')
    cleanup()
    renderAt('/mother/bleeding/measured')
    expect(screen.getByRole('heading', { name: 'Clot: about the size of a loonie' })).toBeInTheDocument()
    expect(scan).toHaveBeenCalledTimes(1)
  })
})
