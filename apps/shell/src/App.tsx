import { useEffect } from 'react';
import { Routes, Route, useLocation, Outlet } from 'react-router-dom';
import { Layout } from './Layout';
import { Placeholder } from './Placeholder';
import { FrontendThumbs } from './FrontendThumbs';
import MarkdownViewer from './MarkdownViewer';
import { shellRoutes } from './routes';
import { getFrontendUrl } from './frontendUrls';
import {
  ShellForbiddenPage,
  ShellBadGatewayPage,
  ShellGatewayTimeoutPage,
  ShellInternalServerErrorPage,
  ShellNotFoundPage,
  ShellServiceUnavailablePage,
} from './ErrorPages';


function RedirectToFrontend({ href }: { href: string | undefined }) {
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  useEffect(() => {
    if (!href) return;
    const incomingReturnUrl = searchParams.get('returnUrl');
    if (incomingReturnUrl && href !== '/login') {
      const target = new URL(href, window.location.origin);
      target.searchParams.set('returnUrl', incomingReturnUrl);
      window.location.href = target.toString();
      return;
    }
    if (href === '/login') {
      const returnPath = searchParams.get('returnUrl')?.replace(/^https?:\/\/[^/]+/, '') || '/';
      const safePath = returnPath.startsWith('/') ? returnPath : `/${returnPath}`;
      const returnUrl = encodeURIComponent(window.location.origin + safePath);
      const separator = href.includes('?') ? '&' : '?';
      window.location.href = `${href}${separator}returnUrl=${returnUrl}`;
    } else {
      window.location.href = href;
    }
  }, [href, search]);
  return null;
}

function LayoutOutlet() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

function App() {
  const flowMonitorBase = getFrontendUrl('/flow-monitor');
  const monitorInstancesHref = flowMonitorBase ? `${flowMonitorBase.replace(/\/+$/, '')}/instances` : undefined;
  const monitorJobsHref = flowMonitorBase ? `${flowMonitorBase.replace(/\/+$/, '')}/jobs` : undefined;

  const routesWithExternalUrl = shellRoutes.filter((r) => {
    const routePath = r.href ?? r.path;
    if (!routePath || routePath === '/' || routePath === '/md-viewer') return false;
    return !!getFrontendUrl(routePath);
  });
  const routesWithPlaceholder = shellRoutes.filter(
    (r) => {
      const routePath = r.path ?? r.href;
      if (!routePath || routePath === '/' || routePath === '/md-viewer') return false;
      return !getFrontendUrl(routePath);
    }
  );

  return (
    <Routes>
      <Route path="/403" element={<ShellForbiddenPage />} />
      <Route path="/404" element={<ShellNotFoundPage />} />
      <Route path="/500" element={<ShellInternalServerErrorPage />} />
      <Route path="/502" element={<ShellBadGatewayPage />} />
      <Route path="/503" element={<ShellServiceUnavailablePage />} />
      <Route path="/504" element={<ShellGatewayTimeoutPage />} />
      <Route element={<LayoutOutlet />}>
        <Route path="/" element={<FrontendThumbs />} />
        <Route path="/md-viewer" element={<MarkdownViewer />} />
        <Route path="/workflow/instances" element={<RedirectToFrontend href={monitorInstancesHref} />} />
        <Route path="/workflow/jobs" element={<RedirectToFrontend href={monitorJobsHref} />} />
        {routesWithExternalUrl.map((r) => (
          <Route
            key={r.path ?? r.href}
            path={r.path ?? r.href}
            element={<RedirectToFrontend href={getFrontendUrl((r.path ?? r.href) as string)} />}
          />
        ))}
        {routesWithPlaceholder.map((r) => (
          <Route
            key={r.path ?? r.href}
            path={r.path ?? r.href}
            element={<Placeholder title={r.label} path={(r.path ?? r.href) as string} />}
          />
        ))}
      </Route>
      <Route path="*" element={<ShellNotFoundPage />} />
    </Routes>
  );
}

export default App;
