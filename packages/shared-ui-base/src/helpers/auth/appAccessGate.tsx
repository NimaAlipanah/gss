import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import type { ForbiddenPageProps, HttpErrorPageProps } from '../../types';
import {
  DEFAULT_FORBIDDEN_MESSAGE_FA,
  type HttpServerErrorStatus,
  registerHttpForbiddenClear,
  registerHttpForbiddenReporter,
  registerHttpServerErrorReporter,
} from './httpAccessGate';

export type ServerErrorPages = Record<
  HttpServerErrorStatus,
  ComponentType<HttpErrorPageProps>
>;

export function AppAccessGateProvider({
  ForbiddenPage,
  ServerErrorPages,
  children,
}: {
  ForbiddenPage: ComponentType<ForbiddenPageProps>;
  ServerErrorPages?: ServerErrorPages;
  children: ReactNode;
}) {
  const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<{ status: HttpServerErrorStatus; message: string } | null>(
    null,
  );

  useEffect(() => {
    registerHttpForbiddenReporter((message) => {
      setForbiddenMessage(message || DEFAULT_FORBIDDEN_MESSAGE_FA);
      setServerError(null);
    });
    registerHttpForbiddenClear(() => {
      setForbiddenMessage(null);
    });
    registerHttpServerErrorReporter(({ status, message }) => {
      setServerError({ status, message });
      setForbiddenMessage(null);
    });
    return () => {
      registerHttpForbiddenReporter(null);
      registerHttpForbiddenClear(null);
      registerHttpServerErrorReporter(null);
    };
  }, []);

  if (forbiddenMessage) {
    return <ForbiddenPage message={forbiddenMessage} />;
  }

  if (serverError && ServerErrorPages) {
    const Page = ServerErrorPages[serverError.status];
    if (Page) {
      return <Page message={serverError.message} />;
    }
  }

  return <>{children}</>;
}
