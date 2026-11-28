import { fireEvent, render, screen } from '@testing-library/react'
import { StoreProvider, createLocalStore } from '@/data'
import { UrgentScreen } from './UrgentScreen'

describe('UrgentScreen', () => {
  it('routes only the call button through the single urgent-call handler', () => {
    const onCall = vi.fn()
    const onBack = vi.fn()
    render(
      <StoreProvider store={createLocalStore({ storage: null, channel: null })}>
        <UrgentScreen
          call={{ line: '911', reportId: 'r1', checkInId: 'c1' }}
          onCall={onCall}
          outcome="call-911"
          heading="Call 911"
          body="You told us about chest pain."
          actionLabel="Call 911"
          actionHref="tel:911"
          onBack={onBack}
          backLabel="Home"
        />
      </StoreProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Home' }))
    expect(onCall).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('link', { name: 'Call 911' }))
    expect(onCall).toHaveBeenCalledWith({ line: '911', reportId: 'r1', checkInId: 'c1' })
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
