import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import './theme.css'

try {
  if (localStorage.getItem("servezy-theme") === "dark") document.documentElement.dataset.theme = "dark"
} catch { /* Storage is optional */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js").catch(() => {
    console.warn("Offline fallback unavailable")
  })
}
