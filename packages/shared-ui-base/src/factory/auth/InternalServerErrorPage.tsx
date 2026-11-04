import type { HttpErrorPageProps } from '../../types';
import { DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function InternalServerErrorPageFactory(parts: any) {
  return function InternalServerErrorPage({
    message = DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA,
    title = 'خطای سرور',
    homeHref = '/',
  }: HttpErrorPageProps) {
    return renderStandaloneErrorPage(parts, {
      code: '500',
      variant: 'internalError',
      title,
      message,
      homeHref,
    });
  };
}
