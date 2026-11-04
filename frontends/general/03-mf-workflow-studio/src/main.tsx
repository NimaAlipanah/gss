import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from '@medu/shared-ui'
import App from './App'
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/600.css'
import '@fontsource/vazirmatn/700.css'
import './fonts.css'

const routerBasename = (import.meta.env.BASE_URL || '/').replace(/\/$/, '') || '/'

// StrictMode intentionally double-invokes effects in dev, causing duplicate API requests per page.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={routerBasename}>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </BrowserRouter>
)
