import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Box, CircularProgress } from '@mui/material';
import { ProductAccessShell, ThemeProvider } from '@integrated-systems/shared-ui';
import { env } from './env';
import { AuthProvider, useAuth } from './context/AuthContext';
import { queryClient } from './lib/queryClient';
import { ImpersonationBanner } from './components/ImpersonationBanner';
import { InternshipFavaUploadActorSync } from './components/InternshipFavaUploadActorSync';
import { InternshipQueryRoleSync } from './components/InternshipQueryRoleSync';
import LegacyAppHost from './legacy/LegacyAppHost';
import { bootstrapInternshipLaunchConfig } from './api/hqRuntime';
import { ensureInternshipGatewaySessionReady } from './api/internshipGatewaySession';
import { bootstrapInternshipConsentLocationTemplate } from './legacy/internshipConsentTemplateBridge';
import { LoginPage } from './pages/LoginPage';

function FullPageLoader() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <CircularProgress />
    </Box>
  );
}

function HostBody() {
  const { user, loading } = useAuth();
  const [launchReady, setLaunchReady] = useState(false);

  useEffect(() => {
    if (loading || !user) {
      setLaunchReady(false);
      return undefined;
    }

    let cancelled = false;
    (async () => {
      await ensureInternshipGatewaySessionReady().catch(() => undefined);
      if (cancelled) return;
      await Promise.all([
        bootstrapInternshipLaunchConfig().catch(() => undefined),
        bootstrapInternshipConsentLocationTemplate().catch(() => null),
      ]);
      if (!cancelled) setLaunchReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  if (loading) return <FullPageLoader />;

  if (!user) {
    return <LoginPage />;
  }

  if (!launchReady) return <FullPageLoader />;

  return (
    <>
      <InternshipQueryRoleSync />
      <InternshipFavaUploadActorSync />
      <ImpersonationBanner />
      <LegacyAppHost />
    </>
  );
}

export default function InternshipHost() {
  const homeHref = `${env.APP_BASENAME.replace(/\/+$/, '')}/`;
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider storageKey="internship-theme" defaultMode="light">
        <AuthProvider>
          <ProductAccessShell homeHref={homeHref}>
            <HostBody />
          </ProductAccessShell>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
