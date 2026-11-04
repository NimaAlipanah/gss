import { createHash, createHmac } from 'node:crypto';
import { buildOpenBadgeAssertionUrl, selectOpenBadgeSecret } from './certificateVerification.js';

export const INTERNSHIP_BADGE_SLUG = 'internship-completion';

export type OpenBadgeCertificateFacts = {
  certificateId: string;
  certificateNumber: string;
  studentName: string;
  school: string;
  province: string;
  region: string;
  issuedAt: string;
  /** فقط برای هش گیرنده؛ در صفحه عمومی و JSON خام برنمی‌گردد. */
  recipientSecret: string;
};

export type OpenBadgeRenderInput = {
  origin: string;
  verified: boolean;
  facts?: OpenBadgeCertificateFacts | null;
  title?: string;
  message?: string;
  showInquiryForm?: boolean;
  hideStatusMark?: boolean;
  inquiryValue?: string;
};

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export function escapeHtml(value: unknown): string {
  return str(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function wantsOpenBadgeJson(acceptHeader: unknown, formatQuery: unknown): boolean {
  const format = str(formatQuery).toLowerCase();
  if (format === 'json' || format === 'jsonld') return true;
  const accept = str(acceptHeader).toLowerCase();
  const jsonAt = accept.indexOf('application/ld+json');
  const plainJsonAt = accept.indexOf('application/json');
  const htmlAt = accept.indexOf('text/html');
  const jsonPos = [jsonAt, plainJsonAt].filter((n) => n >= 0).sort((a, b) => a - b)[0];
  if (jsonPos == null) return false;
  if (htmlAt >= 0 && htmlAt < jsonPos) return false;
  return true;
}

export function openBadgeConfirmationFa(studentName: string): string {
  const name = str(studentName);
  if (!name || name === '—') return 'اصالت این گواهینامه تأیید شد.';
  return `اصالت گواهینامه ${name} تأیید شد.`;
}

function hashRecipient(certificateId: string, recipientSecret: string, salt: string): string {
  const key = selectOpenBadgeSecret();
  if (!key) return '';
  const bound = createHmac('sha256', key)
    .update(`openbadge-recipient|v1|${certificateId}|${String(recipientSecret || '')}`)
    .digest('hex');
  return createHash('sha256').update(`${bound}${salt}`).digest('hex');
}

function issuerId(origin: string): string {
  return `${origin}/api/v1/internship/open-badges/issuer`;
}

function badgeClassId(origin: string): string {
  return `${origin}/api/v1/internship/open-badges/badges/${INTERNSHIP_BADGE_SLUG}`;
}

function badgeImageId(origin: string): string {
  return `${badgeClassId(origin)}/image`;
}

export function buildOpenBadgeIssuer(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://w3id.org/openbadges/v2',
    type: 'Issuer',
    id: issuerId(origin),
    name: 'سامانه کارورزی و کارآموزی',
    url: origin || 'https://medu.ir',
    description: 'صادرکننده گواهینامه پایان دوره کارورزی و کارآموزی هنرستان‌ها',
  };
}

export function buildOpenBadgeClass(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://w3id.org/openbadges/v2',
    type: 'BadgeClass',
    id: badgeClassId(origin),
    name: 'گواهینامه کارورزی',
    description: 'گواهینامه پایان دوره کارورزی هنرستان‌های فنی و حرفه\u200cای و کاردانش',
    image: badgeImageId(origin),
    criteria: {
      narrative:
        'این نشان فقط پس از تأیید نهایی نمره و قبولی هنرجو صادر می\u200cشود. اصالت آن با باز کردن همین نشانی بررسی می\u200cشود.',
    },
    issuer: issuerId(origin),
    tags: ['internship', 'کارورزی'],
  };
}

export function buildOpenBadgeAssertion(
  origin: string,
  facts: OpenBadgeCertificateFacts,
): Record<string, unknown> {
  const assertionUrl = buildOpenBadgeAssertionUrl({ origin, certificateId: facts.certificateId });
  const salt = facts.certificateId.replace(/-/g, '').slice(0, 16);
  const recipientHash = hashRecipient(facts.certificateId, facts.recipientSecret, salt);
  return {
    '@context': 'https://w3id.org/openbadges/v2',
    type: 'Assertion',
    id: assertionUrl,
    recipient: {
      type: 'url',
      hashed: true,
      salt,
      identity: recipientHash ? `sha256$${recipientHash}` : '',
    },
    badge: badgeClassId(origin),
    verification: { type: 'hosted' },
    issuedOn: facts.issuedAt,
    evidence: [
      {
        type: 'Evidence',
        name: 'گواهینامه کارورزی',
        description: `شماره گواهی ${facts.certificateNumber}`,
        genre: 'Certificate',
      },
    ],
    narrative: openBadgeConfirmationFa(facts.studentName),
  };
}

export function internshipBadgeImageSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="28" fill="#0f3d2e"/>
  <circle cx="128" cy="108" r="62" fill="#e8f6ef" stroke="#1f7a4d" stroke-width="8"/>
  <path d="M98 108 l18 18 42-46" fill="none" stroke="#0f3d2e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="128" y="206" text-anchor="middle" font-family="Tahoma, sans-serif" font-size="22" fill="#f4fff8">کارورزی</text>
</svg>`;
}

function detailRow(label: string, value: string, opts?: { mono?: boolean }): string {
  const shown = str(value);
  if (!shown || shown === '—') return '';
  const tdClass = opts?.mono ? ' class="mono"' : '';
  return `<tr><th scope="row">${escapeHtml(label)}</th><td${tdClass}>${escapeHtml(shown)}</td></tr>`;
}

const INQUIRY_FORM_ACTION = '/api/v1/internship/open-badges/inquiry';

function inquiryFormHtml(value: string): string {
  return `<form class="inquiry" method="get" action="${INQUIRY_FORM_ACTION}">
      <div class="inquiry-panel">
        <label for="n">شماره گواهینامه</label>
        <div class="row">
          <input id="n" name="n" inputmode="text" autocomplete="off" spellcheck="false" placeholder="CERT-1405-..." value="${escapeHtml(value)}" />
          <button type="submit">بررسی اصالت</button>
        </div>
        <p class="hint">ورود لازم نیست؛ فقط شماره درج‌شده روی گواهینامه را وارد کنید.</p>
      </div>
    </form>`;
}

function statusBanner(verified: boolean, hideMark: boolean): string {
  if (hideMark) return '';
  if (verified) {
    return `<div class="status status-ok" role="status">
      <span class="status-seal" aria-hidden="true"><span>✓</span></span>
      <div>
        <strong>گواهینامه معتبر است</strong>
        <span>این مدرک در سامانه کارورزی و کارآموزی ثبت شده و قابل استناد است.</span>
      </div>
    </div>`;
  }
  return `<div class="status status-bad" role="status">
      <span class="status-seal" aria-hidden="true"><span>✕</span></span>
      <div>
        <strong>گواهینامه یافت نشد</strong>
        <span>با این مشخصات، گواهینامه‌ای در سامانه ثبت نشده است.</span>
      </div>
    </div>`;
}

/** قاب گوشهٔ هندسی — تزئین صفحه، نه لوگو/نشان ملی. */
function cornerMark(pos: string): string {
  return `<span class="corner corner-${pos}" aria-hidden="true"></span>`;
}

export function renderOpenBadgeVerificationHtml(input: OpenBadgeRenderInput): string {
  const origin = str(input.origin).replace(/\/$/, '');
  const facts = input.facts;
  const verified = Boolean(input.verified && facts);
  const title = str(input.title) || (verified ? 'گواهینامه معتبر است' : 'گواهینامه معتبر نیست');
  const lead =
    str(input.message) ||
    (verified
      ? openBadgeConfirmationFa(facts?.studentName || '')
      : 'با این مشخصات، گواهینامه‌ای در سامانه ثبت نشده است.');
  const assertionUrl =
    verified && facts
      ? buildOpenBadgeAssertionUrl({ origin, certificateId: facts.certificateId })
      : '';
  const embedded =
    verified && facts && origin && assertionUrl
      ? JSON.stringify(buildOpenBadgeAssertion(origin, facts)).replace(/</g, '\\u003c')
      : '';
  const showForm = Boolean(input.showInquiryForm);
  const hideMark = Boolean(input.hideStatusMark);
  const againHref = INQUIRY_FORM_ACTION;
  const pageKind = showForm && !verified ? 'inquiry' : verified ? 'verified' : 'rejected';

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>${escapeHtml(title)} | وزارت آموزش و پرورش</title>
  ${embedded ? `<script type="application/ld+json">${embedded}</script>` : ''}
  <style>
    :root {
      color-scheme: light;
      --ink: #24362d;
      --ink-muted: #66756d;
      --paper: #f3eee3;
      --panel: #fffcf7;
      --line: #d8ccb0;
      --line-strong: #2a4f40;
      --accent: #1d4a3a;
      --ok: #1a6b42;
      --ok-bg: linear-gradient(145deg, #eef8f2, #e0f0e7);
      --bad: #8f3434;
      --bad-bg: linear-gradient(145deg, #faf0f0, #f3e2e2);
      --gold: #a88845;
      --gold-soft: #e6d7b2;
      --header-top: #123328;
      --header-bot: #1d4738;
      --radius: 1rem;
      --radius-sm: 0.7rem;
    }
    * { box-sizing: border-box; }
    @keyframes rise {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes softGlow {
      0%, 100% { box-shadow: 0 0 0 0 rgba(26, 107, 66, 0.16); }
      50% { box-shadow: 0 0 0 9px rgba(26, 107, 66, 0); }
    }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: Tahoma, "Segoe UI", "Iranian Sans", sans-serif;
      color: var(--ink);
      line-height: 1.8;
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
      background-color: var(--paper);
      background-image:
        radial-gradient(ellipse 95% 58% at 50% -12%, rgba(29, 71, 56, 0.48), transparent 62%),
        radial-gradient(circle at 14% 90%, rgba(168, 136, 69, 0.1), transparent 30%),
        radial-gradient(circle at 86% 80%, rgba(29, 74, 58, 0.08), transparent 28%),
        linear-gradient(180deg, var(--header-top) 0, var(--header-bot) 11.75rem, transparent 11.75rem),
        repeating-linear-gradient(
          -18deg,
          transparent 0 12px,
          rgba(29, 74, 58, 0.018) 12px 13px
        );
    }
    .page {
      max-width: 44rem;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
      animation: rise 0.5s ease-out both;
    }
    .masthead {
      color: #f7f2e8;
      text-align: center;
      padding: 0.9rem 1rem 1.8rem;
      position: relative;
    }
    .masthead::before,
    .masthead::after {
      content: "";
      position: absolute;
      top: 1.15rem;
      width: 2.8rem;
      height: 2.8rem;
      border: 1px solid rgba(230, 215, 178, 0.28);
      border-radius: 0.35rem 0.35rem 0 0;
      pointer-events: none;
    }
    .masthead::before {
      right: 0.5rem;
      border-left: 0;
      border-bottom: 0;
      border-radius: 0 0.45rem 0 0;
    }
    .masthead::after {
      left: 0.5rem;
      border-right: 0;
      border-bottom: 0;
      border-radius: 0.45rem 0 0 0;
    }
    .masthead .state {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 400;
      letter-spacing: 0.04em;
      opacity: 0.86;
    }
    .masthead .org {
      margin: 0.5rem 0 0;
      font-size: clamp(1.2rem, 3.8vw, 1.48rem);
      font-weight: 700;
      line-height: 1.65;
      text-shadow: 0 1px 14px rgba(0, 0, 0, 0.18);
    }
    .masthead .ornament {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.7rem;
      margin: 0.9rem 0;
      color: var(--gold-soft);
      opacity: 0.78;
    }
    .masthead .ornament::before,
    .masthead .ornament::after {
      content: "";
      width: 4.25rem;
      height: 1px;
      background: linear-gradient(90deg, transparent, currentColor);
    }
    .masthead .ornament::after {
      background: linear-gradient(270deg, transparent, currentColor);
    }
    .masthead .ornament i {
      width: 0.38rem;
      height: 0.38rem;
      border-radius: 50%;
      background: currentColor;
      opacity: 0.75;
      display: block;
    }
    .masthead .service {
      margin: 0 auto;
      max-width: 28rem;
      font-size: 0.9rem;
      line-height: 1.85;
      font-weight: 400;
      opacity: 0.92;
    }
    .doc {
      position: relative;
      background:
        radial-gradient(circle at 50% 0%, rgba(168, 136, 69, 0.07), transparent 44%),
        linear-gradient(180deg, #fffef9, var(--panel));
      border: 1px solid rgba(168, 136, 69, 0.38);
      border-radius: var(--radius);
      box-shadow:
        0 1px 0 rgba(255, 255, 255, 0.75) inset,
        0 22px 48px rgba(20, 40, 32, 0.12);
      overflow: hidden;
    }
    .doc::before {
      content: "";
      position: absolute;
      inset: 0.65rem;
      border: 1px solid rgba(168, 136, 69, 0.42);
      border-radius: calc(var(--radius) - 0.35rem);
      pointer-events: none;
      z-index: 2;
    }
    .doc::after {
      content: "";
      position: absolute;
      inset: 0.9rem;
      border: 1px solid rgba(29, 74, 58, 0.12);
      border-radius: calc(var(--radius) - 0.5rem);
      pointer-events: none;
      z-index: 2;
    }
    .corner {
      position: absolute;
      width: 1.15rem;
      height: 1.15rem;
      z-index: 3;
      pointer-events: none;
      border-color: rgba(168, 136, 69, 0.75);
      border-style: solid;
      border-width: 0;
      border-radius: 0.15rem;
    }
    .corner-tl { top: 1.1rem; right: 1.1rem; border-top-width: 2px; border-right-width: 2px; }
    .corner-tr { top: 1.1rem; left: 1.1rem; border-top-width: 2px; border-left-width: 2px; }
    .corner-bl { bottom: 1.1rem; right: 1.1rem; border-bottom-width: 2px; border-right-width: 2px; }
    .corner-br { bottom: 1.1rem; left: 1.1rem; border-bottom-width: 2px; border-left-width: 2px; }
    .watermark {
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      opacity: 0.03;
      background-image: repeating-linear-gradient(
          45deg,
          transparent 0 20px,
          #1d4a3a 20px 21px
        ),
        repeating-linear-gradient(
          -45deg,
          transparent 0 20px,
          #1d4a3a 20px 21px
        );
    }
    .doc-inner {
      position: relative;
      z-index: 1;
      padding: 2rem 1.7rem 1.7rem;
    }
    .doc-kicker {
      margin: 0 auto 1.05rem;
      width: fit-content;
      max-width: 100%;
      text-align: center;
      font-size: 0.8rem;
      font-weight: 400;
      color: #7d6630;
      letter-spacing: 0.02em;
      padding: 0.4rem 1rem;
      border-radius: 999px;
      border: 1px solid rgba(168, 136, 69, 0.38);
      background: linear-gradient(180deg, #f9f1dc, #f1e5c2);
      box-shadow: 0 1px 0 rgba(255, 255, 255, 0.65) inset;
    }
    .doc-title {
      margin: 0;
      text-align: center;
      font-size: clamp(1.22rem, 3.6vw, 1.48rem);
      font-weight: 700;
      line-height: 1.75;
      color: var(--accent);
      padding-bottom: 0.95rem;
      position: relative;
    }
    .doc-title::after {
      content: "";
      position: absolute;
      right: 18%;
      left: 18%;
      bottom: 0;
      height: 2px;
      border-radius: 999px;
      background: linear-gradient(90deg, transparent, var(--accent), var(--gold), var(--accent), transparent);
    }
    .lead {
      margin: 1.2rem 0 0;
      text-align: center;
      font-size: 1.02rem;
      font-weight: 400;
      line-height: 2.05;
      color: #31463c;
    }
    .status {
      display: flex;
      gap: 0.95rem;
      align-items: center;
      margin-top: 1.35rem;
      padding: 1rem 1.15rem;
      border: 1px solid transparent;
      border-radius: var(--radius-sm);
      position: relative;
      overflow: hidden;
    }
    .status::before {
      content: "";
      position: absolute;
      inset-inline-start: 0;
      top: 0;
      bottom: 0;
      width: 4px;
      background: currentColor;
      opacity: 0.4;
    }
    .status-seal {
      width: 2.9rem;
      height: 2.9rem;
      border-radius: 50%;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      border: 1.5px solid currentColor;
      background: rgba(255, 255, 255, 0.6);
      position: relative;
    }
    .status-seal::before {
      content: "";
      position: absolute;
      inset: 4px;
      border-radius: 50%;
      border: 1px dashed currentColor;
      opacity: 0.4;
    }
    .status-seal span {
      font-size: 1.2rem;
      font-weight: 700;
      line-height: 1;
    }
    .status strong {
      display: block;
      font-size: 1rem;
      font-weight: 700;
      margin-bottom: 0.2rem;
      line-height: 1.6;
    }
    .status > div > span {
      display: block;
      font-size: 0.88rem;
      font-weight: 400;
      line-height: 1.85;
      opacity: 0.92;
    }
    .status-ok {
      background: var(--ok-bg);
      border-color: rgba(26, 107, 66, 0.22);
      color: var(--ok);
    }
    .status-ok .status-seal { animation: softGlow 2.8s ease-in-out infinite; }
    .status-bad {
      background: var(--bad-bg);
      border-color: rgba(143, 52, 52, 0.22);
      color: var(--bad);
    }
    .facts {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin-top: 1.4rem;
      font-size: 0.95rem;
      background: rgba(255, 255, 255, 0.62);
      border: 1px solid rgba(216, 204, 176, 0.75);
      border-radius: var(--radius-sm);
      overflow: hidden;
    }
    .facts th,
    .facts td {
      padding: 0.85rem 0.9rem;
      border-bottom: 1px solid #ebe4d4;
      line-height: 1.75;
      vertical-align: middle;
    }
    .facts th {
      width: 34%;
      color: var(--ink-muted);
      font-weight: 400;
      text-align: right;
      background: rgba(239, 233, 220, 0.5);
    }
    .facts td {
      font-weight: 700;
      text-align: center;
      word-break: break-word;
    }
    .facts td.mono {
      font-family: Consolas, "Courier New", monospace;
      letter-spacing: 0.03em;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: center;
      color: var(--accent);
      font-weight: 600;
    }
    .facts tr:last-child th,
    .facts tr:last-child td { border-bottom: 0; }
    a { color: var(--accent); }
    .inquiry { margin-top: 1.35rem; }
    .inquiry-panel {
      padding: 1.2rem 1.15rem 1.1rem;
      border-radius: var(--radius-sm);
      background:
        linear-gradient(180deg, rgba(255,255,255,0.92), rgba(248, 243, 232, 0.88));
      border: 1px solid rgba(168, 136, 69, 0.28);
      box-shadow: 0 10px 26px rgba(20, 40, 32, 0.05);
    }
    .inquiry label {
      display: block;
      font-size: 0.9rem;
      font-weight: 400;
      color: var(--ink-muted);
      margin-bottom: 0.5rem;
    }
    .inquiry .row {
      display: flex;
      gap: 0.65rem;
    }
    .inquiry input {
      flex: 1;
      min-width: 0;
      padding: 0.85rem 1rem;
      border: 1px solid #cbbd9a;
      border-radius: var(--radius-sm);
      background: #fff;
      font-family: inherit;
      font-size: 1rem;
      line-height: 1.6;
      color: var(--ink);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .inquiry input:focus {
      outline: none;
      border-color: rgba(29, 74, 58, 0.55);
      box-shadow: 0 0 0 4px rgba(29, 74, 58, 0.1);
    }
    .inquiry button {
      padding: 0.85rem 1.3rem;
      border: 0;
      border-radius: var(--radius-sm);
      background: linear-gradient(180deg, #26634d, #1d4a3a);
      color: #f7f4ec;
      font-family: inherit;
      font-size: 0.95rem;
      font-weight: 700;
      line-height: 1.5;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 8px 18px rgba(29, 74, 58, 0.22);
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    .inquiry button:hover {
      filter: brightness(1.06);
      transform: translateY(-1px);
    }
    .hint {
      color: var(--ink-muted);
      font-size: 0.86rem;
      font-weight: 400;
      line-height: 1.9;
      margin: 0.85rem 0 0;
    }
    .again {
      margin: 1.4rem 0 0;
      text-align: center;
      font-size: 0.92rem;
    }
    .again a {
      display: inline-block;
      padding: 0.55rem 1.15rem;
      border: 1px solid rgba(42, 79, 64, 0.55);
      border-radius: var(--radius-sm);
      text-decoration: none;
      font-weight: 700;
      background: rgba(255,255,255,0.72);
      transition: background 0.15s ease, color 0.15s ease;
    }
    .again a:hover {
      background: var(--accent);
      color: #f7f4ec;
    }
    .footer {
      margin-top: 1.35rem;
      text-align: center;
      color: var(--ink-muted);
      font-size: 0.78rem;
      font-weight: 400;
      line-height: 1.9;
    }
    .footer .rule {
      width: 4.5rem;
      height: 2px;
      border-radius: 999px;
      background: linear-gradient(90deg, transparent, var(--gold), transparent);
      margin: 0 auto 0.75rem;
    }
    @media (max-width: 520px) {
      .masthead::before,
      .masthead::after { display: none; }
      .masthead .ornament::before,
      .masthead .ornament::after { width: 2.4rem; }
      .doc-inner { padding: 1.55rem 1.1rem 1.3rem; }
      .inquiry .row { flex-direction: column; }
      .inquiry button { width: 100%; }
      .facts th, .facts td {
        display: block;
        width: 100%;
        direction: rtl;
      }
      .facts th { text-align: right; background: rgba(239, 233, 220, 0.55); }
      .facts td {
        text-align: center;
        padding-top: 0.15rem;
        font-weight: 700;
        background: transparent;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .page, .status-ok .status-seal { animation: none; }
      .inquiry button { transition: none; }
    }
  </style>
</head>
<body data-page="${pageKind}">
  <div class="page">
    <header class="masthead">
      <p class="state">جمهوری اسلامی ایران</p>
      <p class="org">وزارت آموزش و پرورش</p>
      <div class="ornament" aria-hidden="true"><i></i></div>
      <p class="service">سامانه کارورزی و کارآموزی — استعلام اصالت گواهینامه</p>
    </header>
    <main class="doc">
      ${cornerMark('tl')}${cornerMark('tr')}${cornerMark('bl')}${cornerMark('br')}
      <div class="watermark" aria-hidden="true"></div>
      <div class="doc-inner">
        <p class="doc-kicker">استعلام الکترونیکی رسمی</p>
        <h1 class="doc-title">${escapeHtml(title)}</h1>
        <p class="lead">${escapeHtml(lead)}</p>
        ${statusBanner(verified, hideMark)}
        ${
          verified && facts
            ? `<table class="facts">
      <tbody>
      ${detailRow('شماره گواهینامه', facts.certificateNumber, { mono: true })}
      ${detailRow('هنرستان', facts.school)}
      ${detailRow('استان', facts.province)}
      ${detailRow('منطقه', facts.region)}
      </tbody>
    </table>`
            : ''
        }
        ${showForm ? inquiryFormHtml(str(input.inquiryValue)) : ''}
        ${verified && !showForm ? `<p class="again"><a href="${escapeHtml(againHref)}">استعلام گواهینامه دیگر</a></p>` : ''}
        <footer class="footer">
          <div class="rule" aria-hidden="true"></div>
          <div>مرجع صدور: سامانه کارورزی و کارآموزی</div>
          <div>جعل یا سوءاستفاده از این مدرک پیگرد قانونی دارد.</div>
        </footer>
      </div>
    </main>
  </div>
</body>
</html>`;
}
