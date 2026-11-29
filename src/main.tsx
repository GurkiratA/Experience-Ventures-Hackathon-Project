import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/theme.css'
import { App } from './app/App'
import { createAppStore } from './app/appStore'
import { PHONE_PANEL_PATH, RELAY_WAIT_MS, startPhoneLink } from './phone-link/boot'
import { PhoneLinkPage } from './phone-link/PhoneLinkPage'
import { PhoneStatus } from './phone-link/PhoneStatus'

const root = document.getElementById('root')
if (!root) throw new Error('main: #root element missing from index.html')
const rootElement = root

async function boot() {
  // `npm run phone` and the copy online only: join the laptop's shared demo before the first screen, so a phone opens on it.
  const link = startPhoneLink()
  if (link) await link.ready(RELAY_WAIT_MS)

  // Circle texts go through the circle area's one sender (src/circle/sender.ts), not the store.
  const store = createAppStore()
  link?.attach(store)

  createRoot(rootElement).render(
    <StrictMode>
      {window.location.pathname === PHONE_PANEL_PATH ? (
        <PhoneLinkPage link={link} />
      ) : (
        <>
          {link?.role === 'phone' && <PhoneStatus link={link} />}
          <App store={store} />
        </>
      )}
    </StrictMode>,
  )
}

void boot()
