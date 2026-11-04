import type { HttpErrorPageProps } from '../../types';
import { DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function ServiceUnavailablePageFactory(parts: any) {
  return function ServiceUnavailablePage({
    message = DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA,
    title = 'سرویس در دسترس نیست',
    homeHref = '/',
  }: HttpErrorPageProps) {
    return renderStandaloneErrorPage(parts, {
      code: '503',
      variant: 'serviceUnavailable',
      title,
      message,
      homeHref,
    });
  };
}
