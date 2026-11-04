import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGuestStudentRemovalImpact,
  GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA,
  locationVoidLabelFa,
} from './guestStudentRemovalImpact.js';

const idle = {
  membershipStatus: 'active',
  locationStatus: null,
  className: null,
  gradesFinalized: false,
  certificateIssued: false,
  dailyReportCount: 0,
  surveyCount: 0,
  workplaceCount: 0,
};

describe('guestStudentRemovalImpact', () => {
  it('allows ending an idle guest and keeps an audit sentence', () => {
    const r = buildGuestStudentRemovalImpact(idle);
    assert.equal(r.canRemove, true);
    assert.equal(r.needsAck, true);
    assert.equal(r.items.length, 1);
    assert.equal(r.items[0]?.kind, 'membership');
    assert.match(r.logsKeptFa, /پاک نمی‌شوند/);
  });

  it('voids draft and in-review location with different copy', () => {
    const draft = buildGuestStudentRemovalImpact({ ...idle, locationStatus: 'draft' });
    assert.equal(draft.canRemove, true);
    assert.ok(draft.items.some((i) => i.kind === 'location' && i.locationStatus === 'draft'));
    assert.match(locationVoidLabelFa('draft'), /پیش‌نویس/);

    const submitted = buildGuestStudentRemovalImpact({ ...idle, locationStatus: 'submitted' });
    assert.match(submitted.consequencesFa.join(' '), /جریان بررسی/);

    const approved = buildGuestStudentRemovalImpact({ ...idle, locationStatus: 'approved' });
    assert.match(approved.consequencesFa.join(' '), /تأییدشده/);
  });

  it('lists class, reports, surveys and workplace as void — not delete', () => {
    const r = buildGuestStudentRemovalImpact({
      ...idle,
      className: 'کلاس ۱',
      dailyReportCount: 3,
      surveyCount: 1,
      workplaceCount: 2,
    });
    assert.equal(r.canRemove, true);
    assert.equal(r.items.some((i) => i.kind === 'class' && i.action === 'deactivate'), true);
    assert.equal(r.items.some((i) => i.kind === 'daily_reports' && i.count === 3), true);
    assert.equal(r.items.some((i) => i.kind === 'surveys'), true);
    assert.equal(r.items.some((i) => i.kind === 'workplace_experience'), true);
    assert.match(r.consequencesFa.join(' '), /می‌ماند/);
  });

  it('blocks when grades are final or a certificate exists', () => {
    const grades = buildGuestStudentRemovalImpact({ ...idle, gradesFinalized: true });
    assert.equal(grades.canRemove, false);
    assert.equal(grades.blockReason, 'has_final_grade_or_certificate');
    assert.equal(grades.message, GUEST_STUDENT_FINAL_LOCK_MESSAGE_FA);

    const cert = buildGuestStudentRemovalImpact({ ...idle, certificateIssued: true });
    assert.equal(cert.canRemove, false);
  });
});
