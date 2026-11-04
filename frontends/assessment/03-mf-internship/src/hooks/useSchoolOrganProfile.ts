/**
 * پروفایل هویتی مدرسهٔ کاربر جاری — برای کارت شناسنامه در داشبورد مدیر هنرستان.
 * منبع: بیس‌انتیتی (details-by-paths + by-paths + local-ids) — نه سرویس کارورزی.
 */
import { useQuery } from '@tanstack/react-query';
import { lookupSchoolOrganizationByPath } from '../api/baseEntity';
import {
  emptySchoolOrganProfile,
  schoolOrganProfileFromOrganization,
  type SchoolOrganProfile,
} from '../domain/school/organProfile';
import { orgPathTier, splitOrgPath } from '../roles';

export const schoolOrganProfileQueryKeys = {
  byPath: (orgPath: string) => ['internship', 'school', 'organProfile', orgPath] as const,
};

function normalizeOrganPath(orgPath: string | null | undefined): string {
  const parts = splitOrgPath(orgPath);
  return String(parts.path || orgPath || '')
    .trim()
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .replace(/^ir2o2/i, 'IR2O2');
}

export function isSchoolLevelOrgPath(orgPath: string | null | undefined): boolean {
  const path = normalizeOrganPath(orgPath);
  return Boolean(path) && orgPathTier(path) === 'school';
}

export function useSchoolOrganProfile(orgPath: string | null | undefined): {
  profile: SchoolOrganProfile | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const path = normalizeOrganPath(orgPath);
  const enabled = isSchoolLevelOrgPath(path);

  const query = useQuery({
    queryKey: schoolOrganProfileQueryKeys.byPath(path),
    queryFn: async (): Promise<SchoolOrganProfile> => {
      const result = await lookupSchoolOrganizationByPath(path);
      if (!result || result.success === false) {
        throw new Error('school organ profile lookup failed');
      }
      const organization = result.organization ?? null;
      if (!organization) return emptySchoolOrganProfile(path);
      return schoolOrganProfileFromOrganization(organization, path);
    },
    staleTime: Infinity,
    enabled,
    retry: 1,
  });

  return {
    profile: query.data ?? null,
    isLoading: enabled && query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}
