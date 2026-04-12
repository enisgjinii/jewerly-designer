import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import './index.css'
import App from './App.jsx'
import { luxeTheme } from './theme/luxeTheme'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MantineProvider theme={luxeTheme} defaultColorScheme="light">
      <Notifications position="bottom-center" />
      <App />
    </MantineProvider>
  </StrictMode>,
)
