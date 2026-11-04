import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateLocationWorkflowViewAccess,
  mapLocationWorkflowPresentation,
} from './locationWorkflowPresentation.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';

function mockRow(overrides: Partial<LocationRegistrationRow> = {}): LocationRegistrationRow {
  return {
    id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    student_user_id: 'student-1',
    student_name: 'Test Student',
    school_org_path: 'IR2O2O1O2O3',
    school: 'School A',
    province: 'Tehran',
    region: 'Region 1',
    status: 'submitted',
    org_name: 'Org',
    org_type: 'private',
    assigned_by_manager: false,
    manager_decision_by: null,
    manager_decision_at: null,
    manager_decision_note: '',
    correction_note: '',
    rejection_note: '',
    flow_key: 'internship.location.registration.v1',
    flow_instance_id: 'flow-inst-1',
    current_node: 'manager_review',
    tracking_code: null,
    form_data: {},
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('evaluateLocationWorkflowViewAccess — owner allowed', () => {
  const row = mockRow();
  const ctx = {
    userId: 'student-1',
    isOwner: true,
    isSchoolManager: false,
    isMonitoringStaff: false,
    schoolPath: 'IR2O2O1O2O3',
    rowSchoolOrgPath: row.school_org_path,
  };
  assert.deepEqual(evaluateLocationWorkflowViewAccess(ctx), { ok: true });
});

test('evaluateLocationWorkflowViewAccess — stranger denied', () => {
  const row = mockRow();
  const ctx = {
    userId: 'other-user',
    isOwner: false,
    isSchoolManager: false,
    isMonitoringStaff: false,
    schoolPath: 'IR2O2O1O2O3',
    rowSchoolOrgPath: row.school_org_path,
  };
  const out = evaluateLocationWorkflowViewAccess(ctx);
  assert.equal(out.ok, false);
  if (!out.ok) {
    assert.equal(out.status, 403);
    assert.match(out.message, /مجاز نیست/);
  }
});

test('evaluateLocationWorkflowViewAccess — manager outside territory denied', () => {
  const row = mockRow({ school_org_path: 'IR2O2O9O9O9' });
  const ctx = {
    userId: 'manager-1',
    isOwner: false,
    isSchoolManager: true,
    isMonitoringStaff: false,
    schoolPath: 'IR2O2O1O2O3',
    rowSchoolOrgPath: row.school_org_path,
  };
  const out = evaluateLocationWorkflowViewAccess(ctx);
  assert.equal(out.ok, false);
  if (!out.ok) {
    assert.equal(out.status, 403);
    assert.match(out.message, /حوزه مدرسه/);
  }
});

test('evaluateLocationWorkflowViewAccess — manager in territory allowed', () => {
  const row = mockRow({ school_org_path: 'IR2O2O1O2O3' });
  const ctx = {
    userId: 'manager-1',
    isOwner: false,
    isSchoolManager: true,
    isMonitoringStaff: false,
    schoolPath: 'IR2O2O1O2O3',
    rowSchoolOrgPath: row.school_org_path,
  };
  assert.deepEqual(evaluateLocationWorkflowViewAccess(ctx), { ok: true });
});

test('mapLocationWorkflowPresentation — preserves timeline fields', () => {
  const mapped = mapLocationWorkflowPresentation({
    registrationId: 'reg-1',
    flowKey: 'internship.location.registration.v1',
    flowInstanceId: 'inst-1',
    currentNode: 'node_a',
    status: 'submitted',
    source: 'merged',
    summary: {
      studentName: 'Ali',
      nationalId: '123',
      school: 'S',
      schoolLocalId: '',
      province: '',
      region: '',
      grade: '',
      major: '',
      orgName: '',
      orgType: '',
      orgTypeFa: '',
      activityField: '',
      assignedByManager: false,
      approvalCode: '',
      trackingCode: '',
      createdAt: null,
      updatedAt: null,
      managerDecisionAt: null,
    },
    events: [
      {
        id: 'e1',
        action: 'submitted',
        actionFa: 'ارسال',
        actorUserId: 'u1',
        actorRole: 'student',
        fromStatus: 'draft',
        toStatus: 'submitted',
        comment: '',
        createdAt: '2026-01-01',
      },
    ],
  });
  assert.equal(mapped.registrationId, 'reg-1');
  assert.equal(mapped.flowInstanceId, 'inst-1');
  assert.equal(mapped.events.length, 1);
  assert.equal(mapped.source, 'merged');
});
