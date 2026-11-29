import { render, screen } from '@testing-library/react'
import { PhoneLinkPanel } from './PhoneLinkPanel'
import type { PhoneLink, PhoneLinkStatus } from './relayClient'

// The copy online: the panel's code carries this site's address and the demo's room.
vi.mock('./mode', () => ({ linkMode: 'hosted', phoneLinkEnabled: true }))

function linkWith(status: PhoneLinkStatus): PhoneLink {
  return { role: 'laptop', ready: async () => {}, attach: () => {}, getStatus: () => status, subscribe: () => () => {}, close: () => {} }
}

const ROOM = 'abcdefghijklmnopqrstuv'

describe('phone link panel, online', () => {
  it('shows the code for this site’s phone entry in the demo’s room', () => {
    render(<PhoneLinkPanel link={linkWith({ connection: 'connected', phones: 0, hasDemo: true, room: ROOM })} />)
    expect(screen.getByRole('img', { name: 'QR code for the phone’s address' })).toBeInTheDocument()
    expect(screen.getByText(`${window.location.host}/phone?room=${ROOM}`)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('No phone yet. Wi-Fi or mobile data both work.')
  })

  it('says plainly when sharing is not set up, with no code to scan', () => {
    render(<PhoneLinkPanel link={linkWith({ connection: 'unshared', phones: 0, hasDemo: false, room: null })} />)
    expect(screen.queryByRole('img', { name: 'QR code for the phone’s address' })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(/^Sharing is not set up on this copy, so a phone cannot join\./)
  })

  it('says when the demo server is not answering', () => {
    render(<PhoneLinkPanel link={linkWith({ connection: 'offline', phones: 0, hasDemo: false, room: ROOM })} />)
    expect(screen.getByRole('status')).toHaveTextContent(/^The demo server is not answering\./)
  })
})
