import { APP_API_BASE } from './config';
import { refreshInternshipGatewaySession } from './internshipGatewaySession';
import { isGatewayAccessDeniedMessage, withGatewayAccessRetry } from '../utils/gatewayAccessRetry';

export async function internshipApiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = path.startsWith('http') ? path : `${APP_API_BASE}${path}`;

  return withGatewayAccessRetry(
    async () => {
      const res = await fetch(url, {
        cache: 'no-store',
        credentials: 'include',
        ...init,
        headers: {
          ...(init?.headers || {}),
        },
      });

      if (res.status === 403) {
        const body = (await res.clone().json().catch(() => ({}))) as { message?: string };
        if (isGatewayAccessDeniedMessage(body.message)) {
          throw new Error(body.message);
        }
      }

      return res;
    },
    () => refreshInternshipGatewaySession({ force: true }),
    { maxAttempts: 3 },
  );
}
