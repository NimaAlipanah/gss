/**
 * باید قبل از هر ماژولی که process.env می‌خواند (مثل db/index) import شود.
 * در ESM همهٔ importها hoist می‌شوند؛ پس این فایل اولین import در index.ts است.
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const serviceRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(serviceRoot, '.env') });

/** لوکال: preregistration.test.medu.ir روی گواهی *.medu.ir نمی‌نشیند — همان PREREG_MEDU_TLS_SKIP_VERIFY */
function applyMeduTlsSkipVerifyIfConfigured(): void {
  const v = String(process.env.PREREG_MEDU_TLS_SKIP_VERIFY ?? '')
    .trim()
    .toLowerCase();
  const explicit = v === '1' || v === 'true' || v === 'yes';
  const baseUrl =
    String(process.env.PREREG_MEDU_SERVICES_BASE_URL || '').trim() ||
    'https://preregistration.test.medu.ir';
  const testHost = /preregistration\.test\.medu\.ir/i.test(baseUrl);
  const isProd = process.env.NODE_ENV === 'production';

  if (!explicit && !(testHost && !isProd)) return;

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn(
    explicit
      ? '[internship] PREREG_MEDU_TLS_SKIP_VERIFY: TLS verification disabled (local dev only)'
      : '[internship] auto TLS skip for preregistration.test.medu.ir in non-production (set PREREG_MEDU_TLS_SKIP_VERIFY=0 to disable)',
  );
}

applyMeduTlsSkipVerifyIfConfigured();
