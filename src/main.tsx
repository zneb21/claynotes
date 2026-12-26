import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/gabarito'
import '@fontsource-variable/grandstander'
import '@fontsource-variable/nunito'
import '@fontsource/bagel-fat-one'
import './ui/base.css'
import './ui/layout.css'
import './ui/library.css'
import './ui/study.css'
import './ui/parts.css'
import './ui/clay.css'
import './ui/handmade.css'
import './ui/otter.css'
import { App } from './app/App'
import { ErrorScreen } from './app/ErrorScreen'
import { startIntake } from './app/intake'
import './app/offline'

startIntake()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorScreen>
      <App />
    </ErrorScreen>
  </StrictMode>,
)
