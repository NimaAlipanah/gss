import { Navigate, Route, Routes } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TimingPermissionPage } from './pages/TimingPermissionPage';
import { TimingPermissionCreatePage } from './pages/TimingPermissionCreatePage';
import { KartablPage } from './pages/KartablPage';

function FullPageLoader() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress />
    </Box>
  );
}

export function InternshipRoutes() {
  const { loading, user } = useAuth();

  if (loading) return <FullPageLoader />;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/timing-permission" element={<TimingPermissionPage />} />
        <Route path="/timing-permission/create" element={<TimingPermissionCreatePage />} />
        <Route path="/kartabl" element={<KartablPage />} />
        <Route path="/login" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppShell>
  );
}
