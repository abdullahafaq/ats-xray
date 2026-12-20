import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/radio-canada/400.css'
import '@fontsource/radio-canada/500.css'
import '@fontsource/radio-canada-big/400.css'
import '@fontsource/radio-canada-big/700.css'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
