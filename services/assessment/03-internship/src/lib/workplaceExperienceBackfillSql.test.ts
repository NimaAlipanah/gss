import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertWorkplaceExperienceBackfillDoesNotRewritePublishedColumns,
  WORKPLACE_EXPERIENCE_BACKFILL_MUTABLE_COLUMNS,
  WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL,
} from './workplaceExperienceBackfillSql.js';
import {
  WORKPLACE_EXPERIENCE_CLASS_FK_SQL,
  WORKPLACE_EXPERIENCE_COURSE_SCHEMA_SQL,
  WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL,
} from './workplaceExperienceSchemaSql.js';

const schemaPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../../databases/assessment/03-internship/internship.schema.sql',
);

const normalizeSql = (value: string) => value.replace(/\r\n/g, '\n');

describe('workplace experience backfill safety', () => {
  it('does not assign published columns', () => {
    const violations = assertWorkplaceExperienceBackfillDoesNotRewritePublishedColumns(
      WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL,
    );
    assert.deepEqual(violations, []);
  });

  it('only fills context columns and skips rows that already have a snapshot', () => {
    for (const column of WORKPLACE_EXPERIENCE_BACKFILL_MUTABLE_COLUMNS) {
      assert.match(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL, new RegExp(`\\b${column}\\s*=`));
    }
    assert.match(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL, /context_snapshot IS NULL/g);
    assert.match(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL, /workplace_id IS NOT NULL/);
    assert.match(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL, /student_user_id = e2\.student_user_id/);
  });

  it('keeps the canonical schema aligned with the final course-context shape', () => {
    const schema = normalizeSql(fs.readFileSync(schemaPath, 'utf8'));
    assert.match(schema, /CREATE TABLE IF NOT EXISTS internship\.workplace_experiences/);
    assert.match(schema, /rating_subject TEXT NOT NULL DEFAULT 'workplace'/);
    assert.match(schema, /location_registration_id UUID/);
    assert.match(schema, /operational_class_id UUID REFERENCES internship\.operational_classes/);
    assert.match(schema, /CHECK \(rating_subject = 'workplace' OR workplace_id IS NULL\)/);
    assert.ok(WORKPLACE_EXPERIENCE_COURSE_SCHEMA_SQL.trim().length > 0);
    assert.ok(WORKPLACE_EXPERIENCE_CONTEXT_BACKFILL_SQL.trim().length > 0);
    assert.ok(WORKPLACE_EXPERIENCE_CLASS_FK_SQL.trim().length > 0);
  });
});

describe('workplace experience location anchor', () => {
  it('never writes rows in the runtime location-anchor SQL', () => {
    assert.doesNotMatch(WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL, /\bUPDATE\b|\bDELETE\b|\bINSERT\b/i);
  });

  it('only loosens the subject check: course rows still cannot point at a workplace', () => {
    assert.match(
      WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL,
      /CHECK \(rating_subject = 'workplace' OR workplace_id IS NULL\)/,
    );
    assert.match(WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL, /NOT LIKE '%workplace_id IS NOT NULL%'/);
  });

  it('creates the per-location unique index only when no duplicate active rows exist', () => {
    assert.match(WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL, /HAVING COUNT\(\*\) > 1/);
    assert.match(WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL, /RAISE NOTICE/);
    assert.match(
      WORKPLACE_EXPERIENCE_LOCATION_ANCHOR_SQL,
      /CREATE UNIQUE INDEX uq_we_student_workplace_location_active/,
    );
  });

  it('keeps the canonical schema with the final subject-target check', () => {
    const schema = normalizeSql(fs.readFileSync(schemaPath, 'utf8'));
    assert.match(schema, /CHECK \(rating_subject = 'workplace' OR workplace_id IS NULL\)/);
    assert.match(schema, /uq_we_student_course_location_active/);
  });
});
