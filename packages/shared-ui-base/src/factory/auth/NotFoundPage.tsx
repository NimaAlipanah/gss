import type { NotFoundPageProps } from '../../types';
import { DEFAULT_NOT_FOUND_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function NotFoundPageFactory({ Box, Typography, Button, Paper, HomeIcon, alpha }: any) {
  return function NotFoundPage({
    message = DEFAULT_NOT_FOUND_MESSAGE_FA,
    title = 'صفحه یافت نشد',
    homeHref = '/',
  }: NotFoundPageProps) {
    return renderStandaloneErrorPage(
      { Box, Typography, Button, Paper, HomeIcon, alpha },
      { code: '404', variant: 'notFound', title, message, homeHref },
    );
  };
}
