import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergeHrmCadreWithSchoolPersonnelView,
  nationalCodeKey,
  schoolCadreMemberFromPersonnelView,
} from './schoolCadrePersonnelMerge.js';
import { classifySchoolCadreMember, type SchoolCadreMember } from './schoolCadreRoster.js';
import type { SchoolPersonnelViewRow } from './schoolPersonnelViewRepo.js';

function hrmMember(nationalId: string, cadreKind: SchoolCadreMember['cadreKind'] = 'administrative'): SchoolCadreMember {
  return {
    personnelId: 'tda:hrm-person',
    displayName: 'حمیدرضا نیکزاد',
    nationalId,
    employeeId: '10408936',
    cadreKind,
    isEducational: cadreKind === 'educational',
    isAdministrative: cadreKind === 'administrative',
    educationalRole: cadreKind === 'educational' ? 'supervisor' : null,
    personnelPosition: cadreKind === 'educational' ? 'ART_TEACHER' : 'ADMINISTRATIVE',
    personnelPositionLabel: cadreKind === 'educational' ? 'هنرآموز' : 'معلم متوسطه دوم',
    orgPositionCode: '504',
    firstName: 'حمیدرضا',
    lastName: 'نیکزاد',
    hrmOrgPositionDesc: cadreKind === 'educational' ? 'هنرآموز' : 'معلم متوسطه دوم',
    hrmSignificationHours: '24',
    source: 'hrm_eblagh',
    hasHrmEblagh: true,
    personnelView: null,
    schoolOwnership: 'non_government',
    organizationTypeId: 4,
    sourceMeta: {},
    schoolOrgPath: 'IR2O2',
    major: '',
    majorGroup: '',
    uproBranches: [],
  };
}

function viewRow(overrides: Partial<SchoolPersonnelViewRow> = {}): SchoolPersonnelViewRow {
  return {
    nationalCode: '0099900017',
    personnelCode: '10408936',
    firstName: 'حمیدرضا',
    lastName: 'نیکزاد',
    academicYear: '1404',
    doreTypeId: '1',
    doreTypeTitle: 'ضمن سال',
    roleTypeId: '504',
    roleTitle: 'معلم متوسطه دوم',
    schoolId: '95012773',
    schoolTitle: 'فجر خاتم',
    isOfficial: 'رسمی',
    ...overrides,
  };
}

test('nationalCodeKey — صفر ابتدایی را برای تطبیق نگه می‌دارد', () => {
  assert.equal(nationalCodeKey('0099900017'), '0099900017');
  assert.equal(nationalCodeKey('99900017'), '0099900017');
  assert.equal(nationalCodeKey(''), '');
});

test('merge — یک نفر در HRM و view دو ردیف نمی‌شود', () => {
  const merged = mergeHrmCadreWithSchoolPersonnelView(
    [hrmMember('99900017')],
    [viewRow()],
    'IR2O2',
    classifySchoolCadreMember,
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.source, 'hrm_eblagh');
  assert.equal(merged[0]?.hasHrmEblagh, true);
  assert.equal(merged[0]?.personnelId, 'tda:hrm-person');
  assert.equal(merged[0]?.personnelView?.schoolid, '95012773');
  assert.equal(merged[0]?.personnelView?.isofficial, 'رسمی');
});

test('merge — نفر فقط در view با کد ملی ساخته می‌شود', () => {
  const merged = mergeHrmCadreWithSchoolPersonnelView(
    [],
    [viewRow({ nationalCode: '0099900025', personnelCode: '99000101', firstName: 'مریم', lastName: 'رشیدی‌خالدی', isOfficial: 'غیررسمی' })],
    'IR2O2',
    classifySchoolCadreMember,
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.source, 'school_personnel_view');
  assert.equal(merged[0]?.hasHrmEblagh, false);
  assert.equal(merged[0]?.personnelId, 'view-nid:0099900025');
  assert.equal(merged[0]?.employeeId, '99000101');
  assert.equal(merged[0]?.isAdministrative, true);
  assert.equal(merged[0]?.displayName, 'مریم رشیدی‌خالدی');
});

test('view — هنرآموز آموزشی است و با معلم اداریِ همان کد ملی قاطی نمی‌شود', () => {
  const teacher = schoolCadreMemberFromPersonnelView(
    viewRow(),
    'IR2O2',
    classifySchoolCadreMember,
  );
  const art = schoolCadreMemberFromPersonnelView(
    viewRow({ roleTitle: 'هنرآموز', roleTypeId: '12', nationalCode: '0099900033', personnelCode: '99000102' }),
    'IR2O2',
    classifySchoolCadreMember,
  );
  assert.equal(teacher?.cadreKind, 'administrative');
  assert.equal(art?.cadreKind, 'educational');
  assert.equal(art?.educationalRole, 'supervisor');

  const merged = mergeHrmCadreWithSchoolPersonnelView(
    [hrmMember('0099900033', 'administrative')],
    [viewRow({ roleTitle: 'هنرآموز', roleTypeId: '12', nationalCode: '0099900033', personnelCode: '99000102' })],
    'IR2O2',
    classifySchoolCadreMember,
  );
  assert.equal(merged.length, 2);
  assert.equal(merged.filter((row) => row.hasHrmEblagh).length, 1);
  assert.equal(merged.filter((row) => row.source === 'school_personnel_view').length, 1);
});
