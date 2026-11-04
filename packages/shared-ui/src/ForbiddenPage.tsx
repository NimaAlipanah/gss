import { DEFAULT_FORBIDDEN_MESSAGE_FA } from '@integrated-systems/shared-ui-base';
import { StandaloneErrorPage } from './StandaloneErrorPage';

export interface ForbiddenPageProps {
  message?: string;
  title?: string;
  homeHref?: string;
}

export function ForbiddenPage({
  message = DEFAULT_FORBIDDEN_MESSAGE_FA,
  title = 'دسترسی غیرمجاز',
  homeHref = '/',
}: ForbiddenPageProps) {
  return (
    <StandaloneErrorPage
      code="403"
      variant="forbidden"
      title={title}
      message={message}
      homeHref={homeHref}
    />
  );
}
