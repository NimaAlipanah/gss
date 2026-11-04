import { DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface HttpErrorPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function InternalServerErrorPage({
  message = DEFAULT_INTERNAL_SERVER_ERROR_MESSAGE_FA,
  title = 'خطای سرور',
  homeHref = '/',
}: HttpErrorPageProps) {
  return (
    <StandaloneErrorPage
      code="500"
      variant="internalError"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
