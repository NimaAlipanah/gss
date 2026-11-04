import { DEFAULT_BAD_GATEWAY_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface HttpErrorPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function BadGatewayPage({
  message = DEFAULT_BAD_GATEWAY_MESSAGE_FA,
  title = 'خطای دروازه',
  homeHref = '/',
}: HttpErrorPageProps) {
  return (
    <StandaloneErrorPage
      code="502"
      variant="badGateway"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
