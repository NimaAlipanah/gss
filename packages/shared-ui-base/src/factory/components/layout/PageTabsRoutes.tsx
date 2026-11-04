import { ReactElement } from 'react';
import { Route, Routes } from 'react-router-dom';
import type { PageTabsRoutesProps } from '../../../types';
import {
  BAD_GATEWAY_PATH,
  FORBIDDEN_PATH,
  GATEWAY_TIMEOUT_PATH,
  INTERNAL_SERVER_ERROR_PATH,
  NOT_FOUND_PATH,
  SERVICE_UNAVAILABLE_PATH,
} from '../../../helpers/auth/httpAccessGate';
import { useOptionalAppErrorPages } from '../../../helpers/auth/appErrorPagesContext';

export function PageTabsRoutesFactory({
  PageTabsLayout,
  DefaultIndexRedirect,
  RedirectWhenCurrentPathNotAllowed,
}: {
  PageTabsLayout: React.ComponentType<any>;
  DefaultIndexRedirect: React.ComponentType<any>;
  RedirectWhenCurrentPathNotAllowed: React.ComponentType<any>;
}) {
  return function PageTabsRoutes({ pages, layout }: PageTabsRoutesProps) {
    const errorPages = useOptionalAppErrorPages();
    const ForbiddenPage = errorPages?.ForbiddenPage;
    const NotFoundPage = errorPages?.NotFoundPage;
    const InternalServerErrorPage = errorPages?.InternalServerErrorPage;
    const BadGatewayPage = errorPages?.BadGatewayPage;
    const ServiceUnavailablePage = errorPages?.ServiceUnavailablePage;
    const GatewayTimeoutPage = errorPages?.GatewayTimeoutPage;

    const firstPage = pages.find((p) => p.routes.some((r) => r.path && !r.disabled));
    const firstRoute = firstPage?.routes.find((r) => r.path && !r.disabled);
    const defaultIndexRedirect =
      firstPage && firstRoute
        ? `${firstPage.path_pattern}${firstRoute.path}`.replace(/\/{2,}/g, '/')
        : '/';

    return (
      <>
        <RedirectWhenCurrentPathNotAllowed pages={pages} />
        <Routes>
          {ForbiddenPage ? (
            <Route path={FORBIDDEN_PATH} element={<ForbiddenPage />} />
          ) : null}
          {NotFoundPage ? (
            <Route path={NOT_FOUND_PATH} element={<NotFoundPage />} />
          ) : null}
          {InternalServerErrorPage ? (
            <Route path={INTERNAL_SERVER_ERROR_PATH} element={<InternalServerErrorPage />} />
          ) : null}
          {BadGatewayPage ? <Route path={BAD_GATEWAY_PATH} element={<BadGatewayPage />} /> : null}
          {ServiceUnavailablePage ? (
            <Route path={SERVICE_UNAVAILABLE_PATH} element={<ServiceUnavailablePage />} />
          ) : null}
          {GatewayTimeoutPage ? (
            <Route path={GATEWAY_TIMEOUT_PATH} element={<GatewayTimeoutPage />} />
          ) : null}
          <Route path="/" element={layout}>
            <Route index element={<DefaultIndexRedirect fallbackIfEmptyNav={defaultIndexRedirect} />} />
            {pages.map((page) => {
              if (page.routes.length === 0) return null;
              return (
                <Route key={page.name} path={page.path_pattern} element={<PageTabsLayout page={page} />}>
                  {page.routes.map((route) => (
                    <Route
                      key={`${page.name}-${route.name || route.path}`}
                      path={`${page.path_pattern}${route.path}`}
                      element={route.element as ReactElement}
                    />
                  ))}
                </Route>
              );
            })}
          </Route>
          {NotFoundPage ? <Route path="*" element={<NotFoundPage />} /> : null}
        </Routes>
      </>
    );
  };
}
