import { render, screen } from '@testing-library/react'
import { WeekBar } from './WeekBar'

describe('WeekBar', () => {
  it('labels day 9 as week 2 of 6', () => {
    render(<WeekBar day={9} />)
    expect(screen.getByRole('img', { name: 'Day 9 · week 2 of 6' })).toBeInTheDocument()
  })

  it('fills week 1 fully and week 2 partly on day 9', () => {
    const { container } = render(<WeekBar day={9} />)
    const fills = [...container.querySelectorAll('[data-fill]')].map((el) => el.getAttribute('data-fill'))
    expect(fills).toEqual(['1.00', '0.29', '0.00', '0.00', '0.00', '0.00'])
  })

  it('shows week 6 of 6 on day 42 with no percentages', () => {
    render(<WeekBar day={42} />)
    const bar = screen.getByRole('img', { name: 'Day 42 · week 6 of 6' })
    expect(bar.textContent).not.toMatch(/%/)
  })
})
