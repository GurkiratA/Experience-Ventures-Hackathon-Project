import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UrgentTakeover } from './UrgentTakeover'

const base = {
  outcome: 'contact-care-team' as const,
  heading: 'Contact your care team now',
  body: 'Your pad soaked through in under an hour.',
  actionLabel: 'Call your care team',
  actionHref: 'tel:+15555550100',
}

describe('UrgentTakeover', () => {
  it('is an alertdialog: a headline, one sentence and exactly one action', () => {
    render(<UrgentTakeover {...base} />)
    const dialog = screen.getByRole('alertdialog', { name: base.heading })
    expect(dialog).toHaveAccessibleDescription(base.body)
    const actions = [...within(dialog).queryAllByRole('link'), ...within(dialog).queryAllByRole('button')]
    expect(actions).toHaveLength(1)
    expect(actions[0]).toHaveAccessibleName(base.actionLabel)
    expect(actions[0]).toHaveAttribute('href', base.actionHref)
    expect(screen.getByRole('heading', { name: base.heading })).toHaveFocus()
  })

  it('shows no quoted rule, source line or advice paragraph', () => {
    render(<UrgentTakeover {...base} />)
    const text = screen.getByRole('alertdialog').textContent ?? ''
    expect(text).not.toMatch(/source|PCMCH|published|warning sign/i)
  })

  it('adds only a small back button when onBack is given', async () => {
    const onBack = vi.fn()
    render(<UrgentTakeover {...base} outcome="call-911" actionLabel="Call 911" actionHref="tel:911" onBack={onBack} backLabel="Home" />)
    expect(screen.getAllByRole('link')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Home' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('tells the caller when she taps the action', async () => {
    const onAction = vi.fn()
    render(<UrgentTakeover {...base} actionHref="#call" onAction={onAction} />)
    await userEvent.click(screen.getByRole('link', { name: base.actionLabel }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('reads the extra line as part of its description', () => {
    render(
      <UrgentTakeover {...base}>
        <p>Nurse Priya has your report.</p>
      </UrgentTakeover>,
    )
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(/Nurse Priya has your report/)
  })

  it('never uses diagnosis wording in its own copy', () => {
    render(<UrgentTakeover {...base} />)
    expect(screen.getByRole('alertdialog').textContent ?? '').not.toMatch(/hemorrhage|haemorrhage|detect|you have/i)
  })
})
