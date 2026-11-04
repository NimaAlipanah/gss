import type { HttpErrorPageProps } from '../../types';
import { DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function GatewayTimeoutPageFactory(parts: any) {
  return function GatewayTimeoutPage({
    message = DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA,
    title = 'زمان پاسخ به پایان رسید',
    homeHref = '/',
  }: HttpErrorPageProps) {
    return renderStandaloneErrorPage(parts, {
      code: '504',
      variant: 'gatewayTimeout',
      title,
      message,
      homeHref,
    });
  };
}
