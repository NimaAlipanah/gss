import { DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface HttpErrorPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function ServiceUnavailablePage({
  message = DEFAULT_SERVICE_UNAVAILABLE_MESSAGE_FA,
  title = 'سرویس در دسترس نیست',
  homeHref = '/',
}: HttpErrorPageProps) {
  return (
    <StandaloneErrorPage
      code="503"
      variant="serviceUnavailable"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
