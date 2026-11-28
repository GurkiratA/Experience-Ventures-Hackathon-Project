import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { DEMO_IDS, StoreProvider, createLocalStore, nurseThreadFor, type DemoStore } from '@/data'
import { ThemeProvider } from '@/ui'
import { AskNurse, askNurseLink } from './index'

const realNow = () => new Date(2026, 10, 28, 20, 0)

function renderAt(path: string, store: DemoStore = createLocalStore({ storage: null, channel: null, realNow })) {
  const user = userEvent.setup()
  render(
    <ThemeProvider>
      <StoreProvider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/mother/ask" element={<AskNurse />} />
          </Routes>
        </MemoryRouter>
      </StoreProvider>
    </ThemeProvider>,
  )
  return { store, user }
}

describe('Ask your nurse (/mother/ask)', () => {
  it("shows Maya's thread with both sides labelled, when Priya reads, and a way home", () => {
    renderAt('/mother/ask')
    expect(screen.getByRole('heading', { name: 'Ask your nurse' })).toBeInTheDocument()
    expect(screen.getByText('Nurse Priya reads messages by 9 a.m.')).toBeInTheDocument()
    const log = screen.getByRole('log', { name: 'Messages with Nurse Priya' })
    expect(within(log).getByText('Thanks for the call the other day. Feeling better.')).toHaveTextContent(/^You:/)
    expect(within(log).getByText('Glad to hear it, Maya. Message me any time.')).toHaveTextContent(/^Nurse Priya:/)
    expect(within(log).getByText('Yesterday')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/mother')
  })

  it('sends her message to the store and clears the box', async () => {
    const { store, user } = renderAt('/mother/ask')
    const box = screen.getByRole('textbox', { name: 'Your message' })
    await user.type(box, '  Is some swelling normal?  ')
    await user.click(screen.getByRole('button', { name: 'Send' }))

    const last = nurseThreadFor(store.getSnapshot(), DEMO_IDS.maya).at(-1)
    expect(last).toMatchObject({ motherId: DEMO_IDS.maya, from: 'mother', text: 'Is some swelling normal?' })
    expect(box).toHaveValue('')
    const log = screen.getByRole('log')
    expect(within(log).getByText('Is some swelling normal?')).toHaveTextContent(/^You:/)
    expect(within(log).getByText('Today')).toBeInTheDocument()
  })

  it('does not send an empty or space-only message', async () => {
    const { store, user } = renderAt('/mother/ask')
    const before = store.getSnapshot().nurseMessages.length
    const send = screen.getByRole('button', { name: 'Send' })
    expect(send).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Your message' }), '   ')
    expect(send).toBeDisabled()
    await user.click(send)
    expect(store.getSnapshot().nurseMessages.length).toBe(before)
  })

  it('keeps her text and says why when the message is not sent', async () => {
    const store = createLocalStore({ storage: null, channel: null, realNow })
    store.sendNurseMessage = () => Promise.reject(new Error('No connection.'))
    const { user } = renderAt('/mother/ask', store)
    const box = screen.getByRole('textbox', { name: 'Your message' })
    await user.type(box, 'Hello')
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Not sent. No connection.')
    expect(box).toHaveValue('Hello')
  })

  it("shows another mother's thread with ?mother= and keeps it on the way home", () => {
    renderAt('/mother/ask?mother=mother-rosa')
    expect(screen.queryByRole('log')).not.toBeInTheDocument()
    expect(screen.queryByText(/Feeling better/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/mother?mother=mother-rosa')
  })

  it('shows one plain line for an unknown mother', () => {
    renderAt('/mother/ask?mother=nobody')
    expect(screen.getByText("We couldn't find this mother.")).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('has one call link for anything urgent', () => {
    renderAt('/mother/ask')
    expect(screen.getByRole('link', { name: 'For anything urgent, call' })).toHaveAttribute('href', 'tel:+15195550100')
  })
})

describe('askNurseLink', () => {
  it('keeps ?mother= only when given', () => {
    expect(askNurseLink(null)).toBe('/mother/ask')
    expect(askNurseLink('mother-rosa')).toBe('/mother/ask?mother=mother-rosa')
    expect(askNurseLink('a b&c')).toBe('/mother/ask?mother=a%20b%26c')
  })
})
