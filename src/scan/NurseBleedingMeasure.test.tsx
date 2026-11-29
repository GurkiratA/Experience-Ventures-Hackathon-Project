import { cleanup, render, screen, within } from '@testing-library/react'
import type { BleedingAnswers, BleedingMeasurement, BleedingPhoto, BleedingReport } from '@/domain'
import { evaluateBleeding } from '@/rules'
import { BleedingMeasureBlock } from './NurseBleedingMeasure'

const circleMm = (r: number) => Array.from({ length: 24 }, (_, i) => ({ x: r * Math.cos((i / 24) * 2 * Math.PI), y: r * Math.sin((i / 24) * 2 * Math.PI) }))

const photo: BleedingPhoto = {
  dataUrl: 'data:image/jpeg;base64,AAAA',
  width: 400,
  height: 300,
  outlines: [[{ x: 10, y: 10 }, { x: 60, y: 10 }, { x: 40, y: 50 }]],
  widthLine: [{ x: 10, y: 10 }, { x: 60, y: 10 }],
}

const clotMeasured = { kind: 'clot', size: 'loonie', longestMm: 31.2, outlineMm: circleMm(15.6) } as const
const padMeasured = { kind: 'pad', fill: 'medium', share: 0.4 } as const

function report(answers: BleedingAnswers, measurement?: BleedingMeasurement): BleedingReport {
  return { id: 'r1', motherId: 'm1', submittedAt: '2026-11-28T21:00:00.000Z', kind: 'bleeding', answers, result: evaluateBleeding(answers), measurement }
}

const clotOnly = (clot: BleedingAnswers['clot']): BleedingAnswers => ({ clot, pad: null, rightNow: 'neither' })
const block = () => screen.getByRole('region', { name: 'How her bleeding answers were found' })
const scale = () => screen.getByRole('img', { name: /card outlines at true relative size/ })

describe('BleedingMeasureBlock', () => {
  it('measured clot, sent with photo, confirmed by her', () => {
    render(
      <BleedingMeasureBlock
        report={report(clotOnly('loonie'), { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, measured: clotMeasured, photo })}
      />,
    )
    expect(within(block()).getByText('Measured from photo, confirmed by her')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Her photo of a clot beside the bleeding card.*about 31 mm/ })).toBeInTheDocument()
    expect(screen.getByText('Longest width about 31 mm')).toBeInTheDocument()
    expect(screen.queryByText('Photo not sent')).not.toBeInTheDocument()
    expect(scale()).toHaveAccessibleName(expect.stringMatching(/egg is the published line.*Her answer: Loonie.*about 31 mm, drawn beside Loonie/))
    const svg = scale()
    expect(svg.querySelector('[data-answer="true"]')?.getAttribute('data-step')).toBe('loonie')
    expect(svg.querySelector('[data-hers]')).not.toBeNull()
    expect(svg.querySelector('[data-ring]')).not.toBeNull()
    // Hers sits right after the step it matched.
    const order = [...svg.querySelectorAll('[data-step]')].map((g) => g.getAttribute('data-step'))
    expect(order).toEqual(['pea', 'grape', 'loonie', 'hers', 'egg-or-bigger'])
    expect(screen.queryByText(/Her pad/)).not.toBeInTheDocument()
  })

  it('measured clot changed by her names the step she chose and marks it as her answer', () => {
    render(
      <BleedingMeasureBlock
        report={report(clotOnly('egg-or-bigger'), { checked: 'clot', origin: { clot: 'photo-changed', rightNow: 'hand' }, measured: clotMeasured, photo })}
      />,
    )
    expect(screen.getByText('Measured from photo, changed by her to egg or bigger')).toBeInTheDocument()
    const svg = scale()
    expect(svg.querySelector('[data-answer="true"]')?.getAttribute('data-step')).toBe('egg-or-bigger')
    expect(within(svg as unknown as HTMLElement).getByText('Measured')).toBeInTheDocument()
    expect(svg).toHaveAccessibleName(expect.stringMatching(/Her answer: Egg or bigger.*drawn beside Loonie/))
  })

  it('clot picked by hand shows the scale with her step and no measured outline', () => {
    render(<BleedingMeasureBlock report={report(clotOnly('grape'), { checked: 'clot', origin: { clot: 'hand', rightNow: 'hand' } })} />)
    expect(screen.getByText('Picked by hand from the card')).toBeInTheDocument()
    expect(scale().querySelector('[data-answer="true"]')?.getAttribute('data-step')).toBe('grape')
    expect(scale().querySelector('[data-hers]')).toBeNull()
    expect(screen.queryByText(/Longest width/)).not.toBeInTheDocument()
    expect(screen.queryByText('Photo not sent')).not.toBeInTheDocument()
  })

  it('measured without a photo says the photo was not sent', () => {
    render(<BleedingMeasureBlock report={report(clotOnly('loonie'), { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, measured: clotMeasured })} />)
    expect(screen.getByText('Photo not sent')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Her photo/ })).not.toBeInTheDocument()
    expect(screen.getByText('Longest width about 31 mm')).toBeInTheDocument()
  })

  it('measured pad highlights its picture, gives the stained share and claims nothing about clots', () => {
    const answers: BleedingAnswers = { clot: 'none', pad: { fill: 'medium', timeOnPad: '1-to-2-hours' }, rightNow: 'neither' }
    render(<BleedingMeasureBlock report={report(answers, { checked: 'pad', origin: { padFill: 'photo', timeOnPad: 'hand', rightNow: 'hand' }, measured: padMeasured })} />)
    expect(screen.getByText('Measured from photo, confirmed by her')).toBeInTheDocument()
    expect(screen.getByText('about 40% stained')).toBeInTheDocument()
    expect(screen.getByText('Photo not sent')).toBeInTheDocument()
    const pads = screen.getByRole('list', { name: /pad pictures/ })
    const answer = within(pads).getAllByRole('listitem').filter((li) => li.dataset.answer === 'true')
    expect(answer.map((li) => li.dataset.pad)).toEqual(['medium'])
    expect(within(answer[0]!).getByText('Her answer')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /card outlines/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/clot/i)).not.toBeInTheDocument()
  })

  it('a measure too close to call says so in a few words', () => {
    const answers: BleedingAnswers = { clot: 'none', pad: { fill: 'medium', timeOnPad: '1-to-2-hours' }, rightNow: 'neither' }
    const measured = { kind: 'pad', fill: 'medium', share: 0.16, closeTo: 'light' } as const
    render(<BleedingMeasureBlock report={report(answers, { checked: 'pad', origin: { padFill: 'photo', timeOnPad: 'hand', rightNow: 'hand' }, measured })} />)
    expect(screen.getByText('Measured from photo, confirmed by her')).toBeInTheDocument()
    expect(screen.getByText('about 16% stained')).toBeInTheDocument()
    expect(screen.getByText('Close to the light/medium line')).toBeInTheDocument()
    cleanup()
    render(
      <BleedingMeasureBlock
        report={report(clotOnly('grape'), { checked: 'clot', origin: { clot: 'photo-changed', rightNow: 'hand' }, measured: { ...clotMeasured, longestMm: 25, closeTo: 'grape' } })}
      />,
    )
    expect(screen.getByText('Measured from photo, changed by her to grape')).toBeInTheDocument()
    expect(screen.getByText('Close to the grape/loonie line')).toBeInTheDocument()
  })

  it('a clear measure says nothing about a line', () => {
    render(<BleedingMeasureBlock report={report(clotOnly('loonie'), { checked: 'clot', origin: { clot: 'photo', rightNow: 'hand' }, measured: clotMeasured })} />)
    expect(screen.queryByText(/^Close to/)).not.toBeInTheDocument()
  })

  it('older seed report with no measurement shows her clot on the scale, picked by hand', () => {
    const answers: BleedingAnswers = { clot: 'grape', pad: { fill: 'soaked', timeOnPad: 'under-1-hour' }, rightNow: 'neither' }
    render(<BleedingMeasureBlock report={report(answers)} />)
    expect(screen.getByText('Picked by hand from the card')).toBeInTheDocument()
    expect(scale().querySelector('[data-answer="true"]')?.getAttribute('data-step')).toBe('grape')
    expect(scale().querySelector('[data-hers]')).toBeNull()
    // The answers list above already names her pad; the block shows the one thing she matched.
    expect(screen.queryByRole('list', { name: /pad pictures/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Photo not sent')).not.toBeInTheDocument()
    expect(screen.queryByText(/Measured/)).not.toBeInTheDocument()
  })

  it('older seed report with no clot shows her pad picked by hand and nothing about clots', () => {
    const answers: BleedingAnswers = { clot: 'none', pad: { fill: 'light', timeOnPad: 'longer' }, rightNow: 'neither' }
    render(<BleedingMeasureBlock report={report(answers)} />)
    expect(screen.getByText('Picked by hand from the card')).toBeInTheDocument()
    const pads = screen.getByRole('list', { name: /pad pictures/ })
    expect(within(pads).getAllByRole('listitem').find((li) => li.dataset.answer === 'true')?.dataset.pad).toBe('light')
    expect(screen.queryByText(/stained/)).not.toBeInTheDocument()
    expect(screen.queryByText(/clot/i)).not.toBeInTheDocument()
  })
})
