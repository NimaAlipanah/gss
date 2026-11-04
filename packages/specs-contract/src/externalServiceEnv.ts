/**
 * قرارداد متغیرهای محیطی برای bindingهای `external_services[].name` در spec-runtime.
 * نسخهٔ سرویس (بدون وابستگی به این پکیج): `services/idp/05-spec-runtime-demo/src/utils/domain/externalServiceEnv.ts` — باید همگام بماند.
 *
 * الگو:
 * `SPEC_EXT_<SPEC_FOLDER_NORMALIZED>_<NAME_NORMALIZED>_`
 *
 * هر segment با این نرمال‌سازی ساخته می‌شود:
 * - trim
 * - هر دنبالهٔ غیر `[A-Za-z0-9]` → یک `_`
 * - حذف `_`های ابتدا و انتها
 * - uppercase
 *
 * مثال:
 * `specFolder = "edus-apps/idp/reg-test"`
 * `bindingName = "reg-test-esxi"`
 * → `SPEC_EXT_EDUS_APPS_IDP_REG_TEST_REG_TEST_ESXI_`
 */

/** یک segment نرمال‌شده برای استفاده در نام env؛ خالی اگر ورودی بعد از نرمال‌سازی تهی باشد. */
export function normalizeExternalServiceEnvSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

export function externalServiceEnvKeyMiddleSegment(specFolder: string, bindingName: string): string {
  const folderPart = normalizeExternalServiceEnvSegment(specFolder);
  const bindingPart = normalizeExternalServiceEnvSegment(bindingName);
  if (!folderPart || !bindingPart) return '';
  return `${folderPart}_${bindingPart}`;
}

/** پیشوند کامل برای چسباندن suffixهای کانکتور؛ مثلاً `SPEC_EXT_EDUS_APPS_IDP_REG_TEST_REG_TEST_ESXI_`. */
export function externalServiceEnvKeyPrefix(specFolder: string, bindingName: string): string {
  const part = externalServiceEnvKeyMiddleSegment(specFolder, bindingName);
  if (!part) return '';
  return `SPEC_EXT_${part}_`;
}

/** کلیدهای استاندارد `.env` برای کانکتور `kind=esxi` (همان قرارداد `readEsxiConfigFromEnv`). */
export function externalServiceEsxiEnvVarKeys(specFolder: string, bindingName: string): {
  BASE_URL: string;
  USERNAME: string;
  PASSWORD: string;
  TLS_INSECURE: string;
} | null {
  const p = externalServiceEnvKeyPrefix(specFolder, bindingName);
  if (!p) return null;
  return {
    BASE_URL: `${p}BASE_URL`,
    USERNAME: `${p}USERNAME`,
    PASSWORD: `${p}PASSWORD`,
    TLS_INSECURE: `${p}TLS_INSECURE`,
  };
}

/** کلیدهای استاندارد `.env` برای `kind=http`. */
export function externalServiceHttpEnvVarKeys(specFolder: string, bindingName: string): {
  BASE_URL: string;
  TIMEOUT_MS: string;
  DEFAULT_HEADERS_JSON: string;
  BEARER_TOKEN: string;
} | null {
  const p = externalServiceEnvKeyPrefix(specFolder, bindingName);
  if (!p) return null;
  return {
    BASE_URL: `${p}BASE_URL`,
    TIMEOUT_MS: `${p}TIMEOUT_MS`,
    DEFAULT_HEADERS_JSON: `${p}DEFAULT_HEADERS_JSON`,
    BEARER_TOKEN: `${p}BEARER_TOKEN`,
  };
}

/** کلیدهای استاندارد `.env` برای `kind=kafka`. */
export function externalServiceKafkaEnvVarKeys(specFolder: string, bindingName: string): {
  BROKERS: string;
  CLIENT_ID: string;
  TOPIC: string;
  SSL: string;
  SASL_MECHANISM: string;
  SASL_USERNAME: string;
  SASL_PASSWORD: string;
} | null {
  const p = externalServiceEnvKeyPrefix(specFolder, bindingName);
  if (!p) return null;
  return {
    BROKERS: `${p}BROKERS`,
    CLIENT_ID: `${p}CLIENT_ID`,
    TOPIC: `${p}TOPIC`,
    SSL: `${p}SSL`,
    SASL_MECHANISM: `${p}SASL_MECHANISM`,
    SASL_USERNAME: `${p}SASL_USERNAME`,
    SASL_PASSWORD: `${p}SASL_PASSWORD`,
  };
}
