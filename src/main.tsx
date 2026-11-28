import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/theme.css'
import { App } from './app/App'
import { createLocalStore } from './data'

const root = document.getElementById('root')
if (!root) throw new Error('main: #root element missing from index.html')

const store = createLocalStore()

createRoot(root).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
)
