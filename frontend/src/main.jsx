import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/theme.css'
import App, { preloadPage } from './App.jsx'
import { preloadInitialLanguage } from './i18n/translations'
import { initSocialLogin } from './services/socialLogin'

// Load the Sign in with Apple / Google SDKs early (on the web this also completes the Google popup)
initSocialLogin().catch(() => {})

// Fetch the active locale chunk (non-English only) and the current public page before rendering, so
// prerendered HTML is replaced by the same content, not by a spinner
Promise.all([preloadInitialLanguage(), preloadPage(window.location.pathname)]).then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
