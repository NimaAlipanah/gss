import { Routes, Route } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { getTheme } from '@integrated-systems/shared-ui'
import { LoginPage } from './pages/LoginPage';

export default function App() {
  return (
    <ThemeProvider theme={getTheme('light')}>
      <CssBaseline />
      <Routes>
        <Route path="/" element={<LoginPage />} />
      </Routes>
    </ThemeProvider>
  );
}
