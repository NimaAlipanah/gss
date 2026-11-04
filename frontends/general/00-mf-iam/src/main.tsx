import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { env } from './env';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/material-icons/400.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename={env.APP_BASENAME}>
    <App />
  </BrowserRouter>
);
