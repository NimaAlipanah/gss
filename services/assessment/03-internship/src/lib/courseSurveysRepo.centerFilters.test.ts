import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveSurveyCenterFilterFields,
  type CourseSurveyRow,
} from './courseSurveysRepo.js';

function baseRow(overrides: Partial<CourseSurveyRow> = {}): CourseSurveyRow {
  return {
    id: 's1',
    student_user_id: 'u1',
    student_name: 'دانش‌آموز تست',
    school_org_path: '/1/2/3',
    operational_class_id: 'c1',
    course_permission_id: 'p1',
    permission_item_id: 'i1',
    location_registration_id: 'lr1',
    responses: [],
    submitted_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('resolveSurveyCenterFilterFields — prefers location columns over form_data', () => {
  const fields = resolveSurveyCenterFilterFields(
    baseRow({
      location_org_type: 'private',
      location_province: 'تهران',
      location_region: 'منطقه ۱',
      location_school: 'هنرستان الف',
      location_form_data: {
        orgType: 'governmental',
        province: 'اصفهان',
        region: 'منطقه ۲',
        school: 'هنرستان ب',
        activityField: 'هنر',
        schoolTypeGender: 'female',
        workplaceLocationScope: 'outside_school',
      },
    }),
  );
  assert.equal(fields.orgType, 'private');
  assert.equal(fields.province, 'تهران');
  assert.equal(fields.region, 'منطقه ۱');
  assert.equal(fields.school, 'هنرستان الف');
  assert.equal(fields.activityField, 'هنر');
  assert.equal(fields.gender, 'female');
  assert.equal(fields.locationScope, 'outside_school');
  assert.equal(fields.schoolOrgPath, '/1/2/3');
});

test('resolveSurveyCenterFilterFields — derives locationScope from decisionMode', () => {
  const inside = resolveSurveyCenterFilterFields(
    baseRow({ location_form_data: { decisionMode: 'inside_school_classify' } }),
  );
  const outside = resolveSurveyCenterFilterFields(
    baseRow({ location_form_data: { decisionMode: 'standard' } }),
  );
  assert.equal(inside.locationScope, 'inside_school');
  assert.equal(outside.locationScope, 'outside_school');
});

test('resolveSurveyCenterFilterFields — falls back to form_data schoolName', () => {
  const fields = resolveSurveyCenterFilterFields(
    baseRow({
      school_org_path: '/school/path',
      location_form_data: { schoolName: 'مدرسه فرم' },
    }),
  );
  assert.equal(fields.school, 'مدرسه فرم');
  assert.equal(fields.schoolOrgPath, '/school/path');
});
