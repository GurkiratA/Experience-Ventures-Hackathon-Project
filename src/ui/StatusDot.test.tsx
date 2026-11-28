import { render, screen } from '@testing-library/react'
import { STATUS_TONES } from '@/domain'
import { StatusChip, StatusDot } from './StatusDot'
import { strings } from './strings'

describe('StatusDot', () => {
  it('gives every tone a distinct accessible name', () => {
    render(
      <div>
        {STATUS_TONES.map((tone) => (
          <StatusDot key={tone} tone={tone} />
        ))}
      </div>,
    )
    const names = screen.getAllByRole('img').map((el) => el.getAttribute('aria-label'))
    expect(names).toEqual(STATUS_TONES.map((t) => strings.tone[t]))
    expect(new Set(names).size).toBe(STATUS_TONES.length)
  })

  it('gives every tone a distinct shape, not just a colour', () => {
    const { container } = render(
      <div>
        {STATUS_TONES.map((tone) => (
          <StatusDot key={tone} tone={tone} />
        ))}
      </div>,
    )
    const shapes = [...container.querySelectorAll('svg')].map((svg) =>
      [...svg.children].map((c) => `${c.tagName}:${c.getAttribute('class')?.includes('fill-none') ? 'hollow' : 'filled'}`).join(','),
    )
    expect(new Set(shapes).size).toBe(STATUS_TONES.length)
  })

  it('accepts a custom label', () => {
    render(<StatusDot tone="missed" label="Missed on day 8" />)
    expect(screen.getByRole('img', { name: 'Missed on day 8' })).toBeInTheDocument()
  })

  it('StatusChip shows the word and hides the dot from screen readers', () => {
    render(<StatusChip tone="not-sure" />)
    expect(screen.getByText('Not sure')).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
