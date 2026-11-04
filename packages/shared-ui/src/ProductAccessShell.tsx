import type { ReactNode } from 'react';
import {
  AppAccessGateProvider,
  AppErrorPagesProvider,
  type ServerErrorPages,
} from '@integrated-systems/shared-ui-base';
import { BadGatewayPage } from './BadGatewayPage';
import { ForbiddenPage } from './ForbiddenPage';
import { GatewayTimeoutPage } from './GatewayTimeoutPage';
import { InternalServerErrorPage } from './InternalServerErrorPage';
import { NotFoundPage } from './NotFoundPage';
import { ServiceUnavailablePage } from './ServiceUnavailablePage';

export type ProductAccessShellProps = {
  children: ReactNode;
  /** مسیر بازگشت روی صفحات خطا — معمولاً mount عمومی اپ */
  homeHref?: string;
};

/**
 * پوستهٔ دسترسی محصول: full-page 403/5xx از API + context صفحات خطا برای route guards.
 */
export function ProductAccessShell({ children, homeHref = '/' }: ProductAccessShellProps) {
  const Forbidden = (props: { message?: string; title?: string }) => (
    <ForbiddenPage {...props} homeHref={homeHref} />
  );
  const NotFound = (props: { message?: string; title?: string }) => (
    <NotFoundPage {...props} homeHref={homeHref} />
  );
  const InternalServerError = (props: { message?: string; title?: string }) => (
    <InternalServerErrorPage {...props} homeHref={homeHref} />
  );
  const BadGateway = (props: { message?: string; title?: string }) => (
    <BadGatewayPage {...props} homeHref={homeHref} />
  );
  const ServiceUnavailable = (props: { message?: string; title?: string }) => (
    <ServiceUnavailablePage {...props} homeHref={homeHref} />
  );
  const GatewayTimeout = (props: { message?: string; title?: string }) => (
    <GatewayTimeoutPage {...props} homeHref={homeHref} />
  );

  const serverErrorPages: ServerErrorPages = {
    500: InternalServerError,
    502: BadGateway,
    503: ServiceUnavailable,
    504: GatewayTimeout,
  };

  return (
    <AppErrorPagesProvider
      value={{
        ForbiddenPage: Forbidden,
        NotFoundPage: NotFound,
        InternalServerErrorPage: InternalServerError,
        BadGatewayPage: BadGateway,
        ServiceUnavailablePage: ServiceUnavailable,
        GatewayTimeoutPage: GatewayTimeout,
      }}
    >
      <AppAccessGateProvider ForbiddenPage={Forbidden} ServerErrorPages={serverErrorPages}>
        {children}
      </AppAccessGateProvider>
    </AppErrorPagesProvider>
  );
}
