import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Smile } from 'lucide-react'
import { AnswerTile, AnswerTileGroup } from './AnswerTile'

describe('AnswerTile', () => {
  it('exposes its word and aria-pressed', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<AnswerTile label="Fine" icon={Smile} tone="okay" onClick={onClick} />)
    const tile = screen.getByRole('button', { name: /fine/i })
    expect(tile).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(tile)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<AnswerTile label="Fine" icon={Smile} tone="okay" selected onClick={onClick} />)
    expect(screen.getByRole('button', { name: /fine/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('groups tiles under a label', () => {
    render(
      <AnswerTileGroup label="How are you today?">
        <AnswerTile label="Fine" />
        <AnswerTile label="Not sure" />
      </AnswerTileGroup>,
    )
    const group = screen.getByRole('group', { name: 'How are you today?' })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })
})
