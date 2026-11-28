import { render, screen } from '@testing-library/react'
import { Gallery } from './Gallery'
import { ThemeProvider } from './ThemeProvider'

describe('Gallery', () => {
  it('renders every component without crashing and does not steal focus', () => {
    render(
      <ThemeProvider>
        <Gallery />
      </ThemeProvider>,
    )
    expect(screen.getByRole('heading', { name: 'Component gallery' })).toBeInTheDocument()
    expect(screen.getAllByRole('alertdialog')).toHaveLength(2)
    expect(screen.getAllByRole('img', { name: /week \d of 6/ })).toHaveLength(5)
    expect(document.activeElement).toBe(document.body)
  })
})
