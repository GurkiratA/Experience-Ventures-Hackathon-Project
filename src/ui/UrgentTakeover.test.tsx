import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UrgentTakeover } from './UrgentTakeover'

const base = {
  outcome: 'contact-care-team' as const,
  heading: 'Contact your care team now',
  ruleText: 'Soaking a maxi pad within an hour or passing blood clots larger than an egg.',
  sourceLabel: 'Ontario PCMCH warning signs, March 2026',
  actionLabel: 'Call your care team',
  actionHref: 'tel:+15555550100',
}

describe('UrgentTakeover', () => {
  it('is an alertdialog quoting the rule and source with exactly one action', () => {
    render(<UrgentTakeover {...base} />)
    const dialog = screen.getByRole('alertdialog', { name: base.heading })
    expect(dialog).toHaveAccessibleDescription(new RegExp(base.ruleText.slice(0, 20)))
    expect(within(dialog).getByText(base.ruleText)).toBeInTheDocument()
    expect(within(dialog).getByText(new RegExp(base.sourceLabel))).toBeInTheDocument()

    const actions = [...within(dialog).queryAllByRole('link'), ...within(dialog).queryAllByRole('button')]
    expect(actions).toHaveLength(1)
    expect(actions[0]).toHaveAccessibleName(base.actionLabel)
    expect(actions[0]).toHaveAttribute('href', base.actionHref)
    expect(screen.getByRole('heading', { name: base.heading })).toHaveFocus()
  })

  it('adds only a small back button when onBack is given', async () => {
    const onBack = vi.fn()
    render(<UrgentTakeover {...base} outcome="call-911" actionLabel="Call 911" actionHref="tel:911" onBack={onBack} />)
    expect(screen.getAllByRole('link')).toHaveLength(1)
    const back = screen.getByRole('button', { name: 'Go back' })
    await userEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('tells the caller when she taps the action', async () => {
    const onAction = vi.fn()
    render(<UrgentTakeover {...base} actionHref="#call" onAction={onAction} />)
    await userEvent.click(screen.getByRole('link', { name: base.actionLabel }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('never uses diagnosis wording in its own copy', () => {
    render(<UrgentTakeover {...base} />)
    const text = screen.getByRole('alertdialog').textContent ?? ''
    expect(text).not.toMatch(/hemorrhage|haemorrhage|detect|you have/i)
  })
})

describe('UrgentTakeover: optional intro, extra lines and back label', () => {
  it('shows a custom intro, extra lines under the source and a custom back label', () => {
    render(
      <UrgentTakeover {...base} intro="Call 911 now if:" onBack={() => {}} backLabel="Back to my check">
        <p>Your nurse has your report.</p>
      </UrgentTakeover>,
    )
    const dialog = screen.getByRole('alertdialog', { name: base.heading })
    expect(within(dialog).getByText('Call 911 now if:')).toBeInTheDocument()
    expect(within(dialog).queryByText(/match a published warning sign/)).not.toBeInTheDocument()
    expect(dialog).toHaveAccessibleDescription(/Your nurse has your report/)
    expect(within(dialog).getByRole('button', { name: 'Back to my check' })).toBeInTheDocument()
  })
})
