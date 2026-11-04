import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/material-icons/400.css';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename="/login">
    <App />
  </BrowserRouter>
);
