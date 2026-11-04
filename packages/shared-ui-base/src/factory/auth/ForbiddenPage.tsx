import type { ForbiddenPageProps } from '../../types';
import { DEFAULT_FORBIDDEN_MESSAGE_FA } from '../../helpers/auth/httpAccessGate';
import { renderStandaloneErrorPage } from './standaloneErrorPageLayout';

export function ForbiddenPageFactory({ Box, Typography, Button, Paper, HomeIcon, alpha }: any) {
  return function ForbiddenPage({
    message = DEFAULT_FORBIDDEN_MESSAGE_FA,
    title = 'دسترسی غیرمجاز',
    homeHref = '/',
  }: ForbiddenPageProps) {
    return renderStandaloneErrorPage(
      { Box, Typography, Button, Paper, HomeIcon, alpha },
      { code: '403', variant: 'forbidden', title, message, homeHref },
    );
  };
}
