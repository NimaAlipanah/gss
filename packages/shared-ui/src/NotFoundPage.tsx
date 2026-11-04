import { DEFAULT_NOT_FOUND_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface NotFoundPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function NotFoundPage({
  message = DEFAULT_NOT_FOUND_MESSAGE_FA,
  title = 'صفحه یافت نشد',
  homeHref = '/',
}: NotFoundPageProps) {
  return (
    <StandaloneErrorPage
      code="404"
      variant="notFound"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
