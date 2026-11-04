import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@integrated-systems/shared-ui';
import App from './App';
import { env } from './env';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/material-icons/400.css';

// StrictMode intentionally double-invokes effects in dev, causing duplicate API requests per page.
// Re-enable when using a data layer that dedupes (e.g. React Query/SWR) if desired.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={env.APP_BASENAME}>
    <ThemeProvider storageKey={`${env.APP_NAME}-theme`} defaultMode="light">
      <App />
    </ThemeProvider>
  </BrowserRouter>
);
