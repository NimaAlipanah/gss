import type { HttpErrorPageProps } from '../../types';
import { DEFAULT_BAD_GATEWAY_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function BadGatewayPageFactory(parts: any) {
  return function BadGatewayPage({
    message = DEFAULT_BAD_GATEWAY_MESSAGE_FA,
    title = 'خطای دروازه',
    homeHref = '/',
  }: HttpErrorPageProps) {
    return renderStandaloneErrorPage(parts, {
      code: '502',
      variant: 'badGateway',
      title,
      message,
      homeHref,
    });
  };
}
