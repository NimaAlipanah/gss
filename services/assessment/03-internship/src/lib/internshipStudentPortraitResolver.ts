import type { AuthenticatedRequest } from '../middleware/auth.js';
import {
  buildInternshipStudentPortraitProxyPath,
  buildInternshipStudentPortraitProxyUrl,
  buildSidaStudentPhotoUrl,
  fetchSidaStudentPhotoOutcome,
} from './sidaStudentPhotoUrl.js';
import {
  fetchSavabeghPersonPortrait,
  type InternshipPortraitLookup,
} from './savabeghPersonImageClient.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

export type InternshipCertificatePortrait = {
  url: string;
  mimeType: string;
  source: 'fava' | 'base64' | 'sida';
};

/** پارامترهای استعلام عکس سیدا — برای نمایش در print-data / Network */
export type InternshipPortraitLookupParams = {
  nationalCode: string;
  schoolLocalId: string;
  sidaUpstreamUrl: string | null;
};

export type ResolvedInternshipStudentPortrait = {
  photoUrl: string;
  photoProxyPath: string | null;
  portrait: InternshipCertificatePortrait;
  lookup: InternshipPortraitLookupParams;
};

function uniqueSchoolLocalIds(ids: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    const id = str(raw);
    if (!id || !/^\d+$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function buildLookupParams(nationalCode: string, schoolLocalId: string): InternshipPortraitLookupParams {
  const nat = nationalCode.replace(/\D/g, '');
  const school = str(schoolLocalId);
  return {
    nationalCode: nat,
    schoolLocalId: school,
    sidaUpstreamUrl: school && nat ? buildSidaStudentPhotoUrl(school, nat) : null,
  };
}

function attachLookup(
  result: Omit<ResolvedInternshipStudentPortrait, 'lookup'>,
  nationalCode: string,
  schoolLocalId: string,
): ResolvedInternshipStudentPortrait {
  return {
    ...result,
    lookup: buildLookupParams(nationalCode, schoolLocalId),
  };
}

function toCertificatePortrait(
  lookup: InternshipPortraitLookup,
  nationalCode: string,
  schoolLocalId: string,
): ResolvedInternshipStudentPortrait {
  return attachLookup(
    {
      photoUrl: lookup.displayUrl,
      photoProxyPath: null,
      portrait: {
        url: lookup.displayUrl,
        mimeType: lookup.mimeType,
        source: lookup.source,
      },
    },
    nationalCode,
    schoolLocalId,
  );
}

function sidaProxyPortrait(
  schoolLocalId: string,
  nationalCode: string,
): Omit<ResolvedInternshipStudentPortrait, 'lookup'> | null {
  const proxyPath = buildInternshipStudentPortraitProxyPath(schoolLocalId, nationalCode);
  const proxyUrl = buildInternshipStudentPortraitProxyUrl(schoolLocalId, nationalCode);
  if (!proxyPath || !proxyUrl) return null;
  return {
    photoUrl: proxyUrl,
    photoProxyPath: proxyPath,
    portrait: {
      url: proxyUrl,
      mimeType: 'image/jpeg',
      source: 'sida',
    },
  };
}

function uniquePhotoKeys(keys: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of keys) {
    const digits = str(raw).replace(/\D/g, '');
    if (!digits || digits.length > 12 || seen.has(digits)) continue;
    seen.add(digits);
    out.push(digits);
  }
  return out;
}

function sidaDirectPortrait(
  schoolLocalId: string,
  photoKey: string,
): Omit<ResolvedInternshipStudentPortrait, 'lookup'> | null {
  const url = buildSidaStudentPhotoUrl(schoolLocalId, photoKey);
  if (!url) return null;
  return {
    photoUrl: url,
    photoProxyPath: null,
    portrait: {
      url,
      mimeType: 'image/jpeg',
      source: 'sida',
    },
  };
}

/**
 * عکس پرسنلی گواهی — مثل پیش‌ثبت‌نام از سیدا:
 * 1) schoolId سابقهٔ تحصیلی + کد ملی، و در صورت نیاز کد دانش‌آموزی
 * 2) اگر سرور به CDN نرسد، همان URL را برای مرورگر برمی‌گرداند
 * 3) سوابق fava فقط وقتی سیدا عکسی نداشته باشد
 */
export async function resolveInternshipStudentPortrait(
  req: AuthenticatedRequest,
  input: {
    studentUserId: string;
    nationalCode: string;
    /** ترتیب: schoolId سیدا، سپس local_id مدرسه */
    schoolLocalIds: string[];
    /** کد دانش‌آموزی سیدا — برای عکسی که با کد ملی میزبانی نشده */
    photoFileKeys?: string[];
  },
): Promise<ResolvedInternshipStudentPortrait | null> {
  const studentUserId = str(input.studentUserId);
  const nationalCode = str(input.nationalCode).replace(/\D/g, '');
  const schoolLocalIds = uniqueSchoolLocalIds(input.schoolLocalIds);
  const photoKeys = uniquePhotoKeys([nationalCode, ...(input.photoFileKeys ?? [])]);
  let unreachable: { schoolLocalId: string; photoKey: string } | null = null;

  schoolLoop: for (const schoolLocalId of schoolLocalIds) {
    for (const photoKey of photoKeys) {
      const outcome = await fetchSidaStudentPhotoOutcome(schoolLocalId, photoKey);
      if (outcome.status === 'ok') {
        return attachLookup(
          {
            photoUrl: outcome.dataUrl,
            photoProxyPath: null,
            portrait: {
              url: outcome.dataUrl,
              mimeType: 'image/jpeg',
              source: 'sida',
            },
          },
          photoKey,
          schoolLocalId,
        );
      }
      if (outcome.status === 'unreachable') {
        unreachable = { schoolLocalId, photoKey };
        break schoolLoop;
      }
    }
  }

  if (unreachable) {
    const direct = sidaDirectPortrait(unreachable.schoolLocalId, unreachable.photoKey);
    if (direct) return attachLookup(direct, unreachable.photoKey, unreachable.schoolLocalId);
    const proxied = sidaProxyPortrait(unreachable.schoolLocalId, unreachable.photoKey);
    if (proxied) return attachLookup(proxied, unreachable.photoKey, unreachable.schoolLocalId);
  }

  if (studentUserId) {
    const fromPerson = await fetchSavabeghPersonPortrait(req, studentUserId);
    if (fromPerson?.source === 'fava' || fromPerson?.source === 'base64') {
      return toCertificatePortrait(fromPerson, nationalCode, schoolLocalIds[0] ?? '');
    }
  }

  return null;
}

export function buildPortraitLookupFallback(
  nationalCode: string,
  schoolLocalIds: string[],
): InternshipPortraitLookupParams | null {
  const nat = str(nationalCode).replace(/\D/g, '');
  const schools = uniqueSchoolLocalIds(schoolLocalIds);
  if (nat.length !== 10 || !schools.length) return null;
  return buildLookupParams(nat, schools[0]!);
}
