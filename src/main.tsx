import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/theme.css'
import { App } from './app/App'
import { withCircleTexts } from './circle/withCircleTexts'
import { createLocalStore } from './data'

const root = document.getElementById('root')
if (!root) throw new Error('main: #root element missing from index.html')

// Circle texts go through the circle area's one sender (src/circle/sender.ts), not the store.
const store = withCircleTexts(createLocalStore({ writesCircleTexts: false }))

createRoot(root).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
)
