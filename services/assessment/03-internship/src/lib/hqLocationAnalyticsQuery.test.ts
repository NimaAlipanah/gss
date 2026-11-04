import { describe, expect, it } from 'vitest';
import {
  LR_ANALYTICS_COHORT_BASE,
  SQL_LR_ANALYTICS_FROM,
  SQL_LR_APPROVAL_PATH_BUCKET,
  SQL_LR_FROM_WITH_HINTS,
  SQL_LR_GENDER_BUCKET,
  SQL_LR_GENDER_RAW,
  SQL_LR_IS_APPROVED,
  SQL_LR_ORG_TYPE_BUCKET,
  SQL_LR_PERIOD_TYPE_BUCKET,
  SQL_LR_PERIOD_TYPE_BUCKET_FORM,
  SQL_LR_REGISTRANT_GENDER_RAW,
} from './hqLocationAnalyticsQuery.js';

describe('hqLocationAnalyticsQuery', () => {
  it('excludes draft registrations from analytics cohort', () => {
    expect(LR_ANALYTICS_COHORT_BASE).toContain("<> 'draft'");
    expect(LR_ANALYTICS_COHORT_BASE).toContain('school_org_path');
  });

  it('maps approved status', () => {
    expect(SQL_LR_IS_APPROVED).toContain("'approved'");
  });

  it('normalizes org type buckets', () => {
    expect(SQL_LR_ORG_TYPE_BUCKET).toContain('private');
    expect(SQL_LR_ORG_TYPE_BUCKET).toContain('governmental');
  });

  it('maps period type and registrant gender buckets', () => {
    expect(SQL_LR_PERIOD_TYPE_BUCKET).toContain('SUMMER');
    expect(SQL_LR_PERIOD_TYPE_BUCKET).toContain('DURING_YEAR');
    expect(SQL_LR_GENDER_BUCKET).toContain('MALE');
    expect(SQL_LR_GENDER_BUCKET).toContain('FEMALE');
    expect(SQL_LR_REGISTRANT_GENDER_RAW).toContain("lr.form_data->>'registrantGender'");
  });

  it('uses only explicit registrant gender for analytics buckets', () => {
    expect(SQL_LR_GENDER_BUCKET).toContain("lr.form_data->>'registrantGender'");
    expect(SQL_LR_GENDER_BUCKET).toContain('schoolGenderInferred');
    expect(SQL_LR_GENDER_BUCKET).not.toContain('permit_hint.hint_gender');
    expect(SQL_LR_GENDER_BUCKET).not.toContain('school_gender_map.gender_code');
  });

  it('maps manager approval path from placement mode', () => {
    expect(SQL_LR_APPROVAL_PATH_BUCKET).toContain('inside_school_classify');
    expect(SQL_LR_APPROVAL_PATH_BUCKET).toContain('workplaceLocationScope');
  });

  it('joins permit and timing hints for period/location fallback only', () => {
    expect(SQL_LR_FROM_WITH_HINTS).toContain('permit_requests');
    expect(SQL_LR_FROM_WITH_HINTS).toContain('timing_permission_cases');
    expect(SQL_LR_PERIOD_TYPE_BUCKET).toContain('permit_hint.hint_period');
    expect(SQL_LR_GENDER_RAW).toContain('school_gender_map.gender_code');
  });

  it('uses lightweight analytics from without lateral joins', () => {
    expect(SQL_LR_ANALYTICS_FROM).toBe('internship.location_registrations lr');
    expect(SQL_LR_ANALYTICS_FROM).not.toContain('LATERAL');
    expect(SQL_LR_PERIOD_TYPE_BUCKET_FORM).not.toContain('permit_hint');
    expect(SQL_LR_PERIOD_TYPE_BUCKET_FORM).toContain("lr.form_data->>'periodType'");
  });
});
