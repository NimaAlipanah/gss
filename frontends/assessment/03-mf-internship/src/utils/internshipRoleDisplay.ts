import { orgPathFromNotation, roleLabelFromNotation } from '../roles';

/** fallback وقتی SSO/`roles.title` یا `iam_role_names` عنوان فارسی نداده باشد */
const SPEC_LABELS: Record<string, string> = {
  'app-manager': 'مدیر اپ — کارورزی و کارآموزی',
  hq: 'کارشناس کارورزی و کارآموزی — ستاد',
  'province-expert': 'کارشناس کارورزی و کارآموزی — استان',
  'region-expert': 'کارشناس کارورزی و کارآموزی — منطقه',
  'workshop-expert': 'سرپرست کارگاه — کارورزی و کارآموزی',
  supervisor: 'مربی ناظر — کارورزی و کارآموزی',
};

function specKeyFromNotation(notation: string): string {
  const full = String(notation || '').trim();
  if (!full) return '';
  const left = full.includes('@') ? full.split('@')[0]!.trim() : full;
  const lower = left.toLowerCase();
  if (lower.includes('roles.student')) return 'roles.student';
  if (lower.includes('roles.admin')) return 'roles.admin';
  const parts = left.split('.');
  return (parts[parts.length - 1] || left).trim();
}

function staticFallbackTitle(roleNotation: string): string {
  const spec = specKeyFromNotation(roleNotation);
  return (
    SPEC_LABELS[spec] ||
    SPEC_LABELS[spec.toLowerCase()] ||
    spec.replace(/-/g, ' ').replace(/_/g, ' ')
  );
}

export function getInternshipRoleDisplayParts(roleNotation: string): { title: string; organName: string } {
  const title = roleLabelFromNotation(roleNotation) || staticFallbackTitle(roleNotation);
  const pathPart = orgPathFromNotation(roleNotation);
  if (!pathPart) return { title, organName: '' };
  return { title, organName: pathPart.replace(/^ir2o2/i, 'IR2O2') };
}

export function getInternshipRoleDisplayLabel(roleNotation: string): string {
  const { title, organName } = getInternshipRoleDisplayParts(roleNotation);
  return organName ? `${title} — ${organName}` : title;
}
