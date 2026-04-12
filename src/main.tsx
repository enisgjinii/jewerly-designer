import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import './index.css'
import App from './App'
import { luxeTheme } from './theme/luxeTheme'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element was not found.')
}

createRoot(rootElement).render(
  <StrictMode>
    <MantineProvider theme={luxeTheme} defaultColorScheme="light">
      <Notifications position="bottom-center" />
      <App />
    </MantineProvider>
  </StrictMode>,
)
