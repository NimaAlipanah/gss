import { DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface HttpErrorPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function GatewayTimeoutPage({
  message = DEFAULT_GATEWAY_TIMEOUT_MESSAGE_FA,
  title = 'زمان پاسخ به پایان رسید',
  homeHref = '/',
}: HttpErrorPageProps) {
  return (
    <StandaloneErrorPage
      code="504"
      variant="gatewayTimeout"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
