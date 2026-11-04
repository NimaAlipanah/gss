/**
 * خطاهای benign DOM هنگام تعویض نقش/مسیر در legacy+embed را suppress می‌کند
 * بدون teardown تهاجمی که embedهای فعال (تایم‌لاین، رسید) را خراب کند.
 */

function errorText(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  const e = err as { message?: string; stack?: string; name?: string };
  return String(e.stack || e.message || e.name || err);
}

export function isBenignLegacyDomError(err: unknown): boolean {
  const text = errorText(err);
  if (!text) return false;
  if (/سرویس در دسترس نیست|flow-catalog unavailable|502|503|Bad Gateway/i.test(text)) {
    return true;
  }
  return (
    /NotFoundError/i.test(text) &&
    (/removeChild/i.test(text) || /commitDeletionEffects/i.test(text))
  ) || (
    /Failed to execute 'removeChild' on 'Node'/i.test(text)
  ) || (
    /The node to be removed is not a child of this node/i.test(text)
  );
}

const FATAL_OVERLAY_ID = 'internship-fatal-overlay';

function showFatalOverlay(err: unknown): void {
  if (typeof document === 'undefined') return;
  const msg = errorText(err).replace(/</g, '&lt;');
  if (!msg.trim()) return;
  if (/removeChild|NotFoundError/i.test(msg) && document.getElementById(FATAL_OVERLAY_ID)) {
    return;
  }

  // eslint-disable-next-line no-console
  console.error('[mf-internship fatal]', err);

  let overlay = document.getElementById(FATAL_OVERLAY_ID);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = FATAL_OVERLAY_ID;
    overlay.setAttribute(
      'style',
      'position:fixed;inset:0;z-index:99999;overflow:auto;background:rgba(255,255,255,0.97);padding:16px',
    );
    document.body.appendChild(overlay);
  }
  overlay.innerHTML =
    '<pre style="white-space:pre-wrap;direction:ltr;text-align:left;font:12px/1.5 monospace;color:#b91c1c;margin:0">' +
    msg +
    '</pre>';
}

export function installLegacyDomErrorGuard(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __INTERNSHIP_DOM_GUARD__?: boolean };
  if (w.__INTERNSHIP_DOM_GUARD__) return;
  w.__INTERNSHIP_DOM_GUARD__ = true;

  window.addEventListener(
    'error',
    (ev) => {
      const target = ev.target as HTMLElement | null;
      if (
        target &&
        target !== (window as unknown as HTMLElement) &&
        (target.tagName === 'IMG' || target.tagName === 'SCRIPT' || target.tagName === 'LINK')
      ) {
        ev.preventDefault();
        return;
      }
      if (isBenignLegacyDomError(ev.error || ev.message)) {
        ev.preventDefault();
        // eslint-disable-next-line no-console
        console.debug('[mf-internship] suppressed benign DOM error during legacy transition');
        return;
      }
      showFatalOverlay(ev.error || ev.message);
    },
    true,
  );

  window.addEventListener('unhandledrejection', (ev) => {
    if (isBenignLegacyDomError(ev.reason)) {
      ev.preventDefault();
      // eslint-disable-next-line no-console
      console.debug('[mf-internship] suppressed benign DOM rejection during legacy transition');
      return;
    }
    showFatalOverlay(ev.reason);
  });
}
