import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deriveLocationScopeFromFormData,
  experiencePublishLabelFa,
  isStaffVisibleExperienceStatus,
  ratingSubjectLabelFa,
  readExperienceContextSnapshot,
} from './workplaceExperienceContext.js';

describe('deriveLocationScopeFromFormData', () => {
  it('reads explicit scopes', () => {
    assert.equal(
      deriveLocationScopeFromFormData({ workplaceLocationScope: 'inside_school' }),
      'inside_school',
    );
    assert.equal(
      deriveLocationScopeFromFormData({ workplaceLocationScope: 'outside_school' }),
      'outside_school',
    );
  });

  it('maps inside_school_classify to inside school', () => {
    assert.equal(
      deriveLocationScopeFromFormData({ placementMode: 'inside_school_classify' }),
      'inside_school',
    );
  });

  it('returns null when there is no form', () => {
    assert.equal(deriveLocationScopeFromFormData(null), null);
  });
});

describe('experience presentation labels', () => {
  it('keeps center rating language for workplace rows', () => {
    assert.equal(ratingSubjectLabelFa('workplace'), 'امتیاز مرکز');
    assert.equal(experiencePublishLabelFa('approved', 'workplace'), 'منتشرشده روی مرکز');
    assert.equal(experiencePublishLabelFa('pending_review', 'workplace'), 'در انتظار انتشار روی مرکز');
    assert.equal(experiencePublishLabelFa('rejected', 'workplace'), 'منتشر نشده روی مرکز');
    assert.equal(experiencePublishLabelFa('withdrawn', 'workplace'), 'حذف‌شده توسط هنرجو');
  });

  it('labels course opinions as course records, not center publication', () => {
    assert.equal(ratingSubjectLabelFa('course'), 'امتیاز دوره');
    assert.equal(experiencePublishLabelFa('submitted', 'course'), 'ثبت‌شده برای دوره');
    assert.equal(experiencePublishLabelFa('draft', 'course'), 'پیش‌نویس');
  });

  it('does not claim center publication before the location is in the bank', () => {
    assert.equal(experiencePublishLabelFa('pending_review', 'workplace', false), 'در انتظار تأیید مدیر');
    assert.equal(experiencePublishLabelFa('approved', 'workplace', false), 'تأییدشده برای انتشار');
    assert.equal(experiencePublishLabelFa('rejected', 'workplace', false), 'منتشر نشده');
  });

  it('hides drafts and withdrawn from the staff panel', () => {
    assert.equal(isStaffVisibleExperienceStatus('draft'), false);
    assert.equal(isStaffVisibleExperienceStatus('withdrawn'), false);
    assert.equal(isStaffVisibleExperienceStatus('submitted'), true);
    assert.equal(isStaffVisibleExperienceStatus('approved'), true);
  });
});

describe('readExperienceContextSnapshot', () => {
  it('drops non-objects and normalizes subject', () => {
    assert.equal(readExperienceContextSnapshot(['x']), null);
    const snap = readExperienceContextSnapshot({
      source: 'backfill',
      ratingSubject: 'course',
      schoolName: 'هنرستان نمونه',
      locationScope: 'inside_school',
    });
    assert.equal(snap?.source, 'backfill');
    assert.equal(snap?.ratingSubject, 'course');
    assert.equal(snap?.schoolName, 'هنرستان نمونه');
    assert.equal(snap?.locationScope, 'inside_school');
  });
});
