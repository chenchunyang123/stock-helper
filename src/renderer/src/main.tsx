import './styles/globals.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { FloatingTickerApp } from './FloatingTickerApp'

// Apply dark mode by default
document.documentElement.classList.add('dark')

// Detect if this is the floating window
const params = new URLSearchParams(window.location.search)
const isFloating = params.get('mode') === 'floating'

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isFloating ? <FloatingTickerApp /> : <App />}</StrictMode>
)
