import type { ForbiddenPageProps, NotFoundPageProps } from '../../types';
import { DEFAULT_FORBIDDEN_MESSAGE_FA, DEFAULT_NOT_FOUND_MESSAGE_FA } from './httpAccessGate';

export function MinimalForbiddenFallback({
  message = DEFAULT_FORBIDDEN_MESSAGE_FA,
  title = 'دسترسی غیرمجاز',
  homeHref = '/',
}: ForbiddenPageProps) {
  return (
    <div
      dir="rtl"
      style={{
        position: 'fixed',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#fafafa',
        textAlign: 'center',
      }}
    >
      <div>
        <div style={{ fontSize: 12, letterSpacing: 2, color: '#666' }}>403</div>
        <h1 style={{ margin: '8px 0 12px' }}>{title}</h1>
        <p style={{ margin: '0 0 20px', color: '#555', lineHeight: 1.8 }}>{message}</p>
        <a href={homeHref}>بازگشت به صفحهٔ اصلی</a>
      </div>
    </div>
  );
}

export function MinimalNotFoundFallback({
  message = DEFAULT_NOT_FOUND_MESSAGE_FA,
  title = 'صفحه یافت نشد',
  homeHref = '/',
}: NotFoundPageProps) {
  return (
    <div
      dir="rtl"
      style={{
        position: 'fixed',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#fafafa',
        textAlign: 'center',
      }}
    >
      <div>
        <div style={{ fontSize: 12, letterSpacing: 2, color: '#666' }}>404</div>
        <h1 style={{ margin: '8px 0 12px' }}>{title}</h1>
        <p style={{ margin: '0 0 20px', color: '#555', lineHeight: 1.8 }}>{message}</p>
        <a href={homeHref}>بازگشت به صفحهٔ اصلی</a>
      </div>
    </div>
  );
}
