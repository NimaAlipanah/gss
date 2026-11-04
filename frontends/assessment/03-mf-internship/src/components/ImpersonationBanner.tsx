import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ImpersonationApiError, stopImpersonation } from '../api/impersonation';
import { syncInternshipAfterImpersonationChange } from '../legacy/internshipRoleSwitchSync';
import { HQ_IMPERSONATE_HASH_ROUTE, navigateLegacyHash } from '../utils/legacyHashRoute';

function toPersianDigits(s: string): string {
  return s.replace(/[0-9]/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch);
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return toPersianDigits(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

export function ImpersonationBanner() {
  const { impersonation, activeRole, refreshSession, getRoleDisplayLabel } = useAuth();
  const [now, setNow] = useState(() => Date.now());
  const [exiting, setExiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!impersonation) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [impersonation]);

  const expiresMs = useMemo(
    () => (impersonation ? new Date(impersonation.expiresAt).getTime() : 0),
    [impersonation],
  );
  const remainingMs = Math.max(0, expiresMs - now);

  useEffect(() => {
    if (!impersonation) return;
    if (remainingMs > 0) return;
    void syncInternshipAfterImpersonationChange(refreshSession);
  }, [impersonation, remainingMs, refreshSession]);

  const handleStop = useCallback(async () => {
    if (exiting) return;
    setExiting(true);
    setError(null);
    try {
      await stopImpersonation('manual_stop_banner');
      await syncInternshipAfterImpersonationChange(refreshSession);
      navigateLegacyHash(HQ_IMPERSONATE_HASH_ROUTE);
    } catch (e) {
      const msg =
        e instanceof ImpersonationApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : 'خطا در خروج از حالت تست';
      setError(msg);
    } finally {
      setExiting(false);
    }
  }, [exiting, refreshSession]);

  if (!impersonation) return null;

  const activeRoleLabel = activeRole
    ? getRoleDisplayLabel(activeRole)
    : impersonation.activeRole
      ? getRoleDisplayLabel(impersonation.activeRole)
      : 'نقش پیش‌فرض کاربر';

  const exitButton = (
    <button
      type="button"
      onClick={() => void handleStop()}
      disabled={exiting}
      style={{
        background: '#fff',
        color: '#b91c1c',
        border: 'none',
        borderRadius: 8,
        padding: '6px 14px',
        fontWeight: 700,
        cursor: exiting ? 'progress' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 13,
        boxShadow: '0 1px 6px rgba(0,0,0,0.18)',
        opacity: exiting ? 0.85 : 1,
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
        logout
      </span>
      {exiting ? 'در حال خروج…' : 'خروج از حالت تست'}
    </button>
  );

  return (
    <div
      role="status"
      aria-live="polite"
      dir="rtl"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 1500,
        width: '100%',
        background: 'linear-gradient(90deg, #b91c1c 0%, #ef4444 60%, #f97316 100%)',
        color: '#fff',
        boxShadow: '0 2px 14px rgba(185,28,28,0.32)',
        borderBottom: '1px solid rgba(255,255,255,0.18)',
      }}
    >
      <div
        style={{
          maxWidth: 1400,
          margin: '0 auto',
          padding: '8px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          fontFamily: 'inherit',
          position: 'relative',
          paddingRight: 168,
        }}
      >
        <div
          aria-hidden
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.18)',
            fontSize: 18,
            lineHeight: 1,
          }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
            visibility
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <span>حالت تست/پایلوت ستاد:</span>
            <span style={{ background: 'rgba(0,0,0,0.18)', padding: '2px 8px', borderRadius: 999 }}>
              {impersonation.target.displayName}
            </span>
            <span style={{ fontSize: 12, opacity: 0.92 }}>کد ملی:</span>
            <span style={{ fontFamily: 'monospace', fontSize: 13, direction: 'ltr' }}>
              {toPersianDigits(impersonation.target.natcode)}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 12, opacity: 0.95 }}>
            <span>
              نقش فعال: <strong>{activeRoleLabel}</strong>
            </span>
            <span aria-hidden>•</span>
            <span>
              زمان باقی‌مانده:{' '}
              <strong style={{ fontFamily: 'monospace', direction: 'ltr' }}>{formatRemaining(remainingMs)}</strong>
            </span>
            <span aria-hidden>•</span>
            <span>
              ورود توسط: <strong>{impersonation.original.displayName}</strong>
            </span>
          </div>
          {error ? (
            <div
              style={{
                fontSize: 12,
                color: '#fff',
                background: 'rgba(0,0,0,0.25)',
                borderRadius: 6,
                padding: '4px 8px',
                marginTop: 4,
              }}
            >
              {error}
            </div>
          ) : null}
        </div>

        <div
          style={{
            position: 'absolute',
            right: 14,
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 1601,
          }}
        >
          {exitButton}
        </div>
      </div>
    </div>
  );
}
