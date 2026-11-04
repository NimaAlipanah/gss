import type { InternshipMonitoringCaseDetail } from '../api/monitoring';
import { faFlowTimelineAction } from './internshipFlowTimelinePresentation';
import { orgPathFromNotation, orgPathTier, roleLabelFromNotation } from '../roles';
import { formatSchoolNameWithLocalId } from './schoolDisplayName';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function isRoleNotation(value: string): boolean {
  if (!value) return false;
  if (value.includes('@')) return true;
  return value.startsWith('roles.') || value.includes('internship.roles') || value.includes('apps.internship');
}

function formatOrgPart(
  orgPath: string | null,
  caseDetail: InternshipMonitoringCaseDetail | null,
  organNames: Record<string, string>,
): string {
  const path = str(orgPath).replace(/^ir2o2/i, 'IR2O2');
  const tier = orgPathTier(path);
  const summary = caseDetail?.summary;

  if (tier === 'school') {
    const name = (path && organNames[path]) || str(summary?.schoolName);
    const code = str(summary?.schoolLocalId);
    return formatSchoolNameWithLocalId(name, code);
  }
  if (tier === 'region' || tier === 'province') {
    return path ? organNames[path] || '' : '';
  }
  if (tier === 'hq') return 'ستاد وزارت آموزش و پرورش';
  return '';
}

export function resolveMonitoringActorDisplayClient(
  actorId: string | null | undefined,
  actorRole: string | null | undefined,
  caseDetail: InternshipMonitoringCaseDetail | null,
  organNames: Record<string, string>,
  roleTitleFromIam?: (notation: string) => string,
): string {
  const id = str(actorId);
  const role = str(actorRole);

  if ((!id && !role) || id === 'system' || role === 'system') return 'سامانه';

  let notation = '';
  if (isRoleNotation(id)) notation = id;
  else if (isRoleNotation(role)) notation = role;

  const roleTitle = notation
    ? roleTitleFromIam?.(notation) || roleLabelFromNotation(notation)
    : roleLabelFromNotation(role) || role;

  let personName = '';
  if (notation.toLowerCase().includes('roles.admin')) {
    personName = str(caseDetail?.participants?.managerName);
  }

  const orgPath = notation ? orgPathFromNotation(notation) : null;
  const orgPart = formatOrgPart(orgPath, caseDetail, organNames);

  const parts = [personName, roleTitle, orgPart].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  if (roleTitle && !roleTitle.includes('@')) return roleTitle;
  return 'سامانه';
}

export function resolveMonitoringActionLabel(
  action: string | null | undefined,
  actionFa?: string | null,
): string {
  const fromApi = str(actionFa);
  if (fromApi) return fromApi;
  return faFlowTimelineAction(action);
}
