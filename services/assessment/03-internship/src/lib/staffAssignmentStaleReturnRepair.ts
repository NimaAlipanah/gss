/**
 * ترمیم پروندهٔ «در صف منطقه ولی با تصمیم بازگشت» زیر قفل FOR UPDATE.
 * این ترکیب مدیر را قفل می‌کند، در ورودی کارشناس می‌ماند و تأیید/بازگشت آن conflict می‌دهد.
 */
import {
  findProfileById,
  appendCourseStaffAssignmentEvent,
  type CourseStaffAssignmentProfileRow,
} from './courseStaffAssignmentProfileRepo.js';
import {
  isStaleReturnDecisionOnRegionQueue,
  staleReturnDecisionRepair,
  type StaleReturnDecisionRepair,
} from './staffAssignmentFlowKeys.js';
import { runWithLockedStaffAssignmentProfile } from './staffAssignmentProfileLock.js';

export async function repairStaleReturnDecisionOnRegionQueue(
  profile: CourseStaffAssignmentProfileRow,
): Promise<CourseStaffAssignmentProfileRow> {
  if (!isStaleReturnDecisionOnRegionQueue(profile)) return profile;

  const outcome = await runWithLockedStaffAssignmentProfile<StaleReturnDecisionRepair | null>(
    profile.id,
    async (client, locked) => {
      if (!isStaleReturnDecisionOnRegionQueue(locked)) return null;
      const last = await client.query<{ at: Date | null }>(
        `SELECT MAX(created_at) AS at
         FROM internship.course_staff_assignment_events
         WHERE profile_id = $1 AND action = 'submitted_to_region'`,
        [locked.id],
      );
      const repair = staleReturnDecisionRepair({
        regionDecidedAt: locked.region_decided_at,
        lastSubmittedAt: last.rows[0]?.at ?? null,
      });
      if (repair === 'requeue') {
        await client.query(
          `UPDATE internship.course_staff_assignment_profiles SET
             region_decision = NULL,
             region_status = 'pending',
             region_decided_at = NULL,
             updated_at = NOW()
           WHERE id = $1`,
          [locked.id],
        );
      } else {
        await client.query(
          `UPDATE internship.course_staff_assignment_profiles SET
             workflow_status = 'region_returned',
             flow_business_state = 'region_returned',
             region_status = 'returned',
             updated_at = NOW()
           WHERE id = $1`,
          [locked.id],
        );
      }
      return repair;
    },
  );

  if (outcome) {
    await appendCourseStaffAssignmentEvent({
      profileId: profile.id,
      action: 'stale_return_decision_repaired',
      actorRole: 'system',
      fromStatus: 'submitted_to_region',
      toStatus: outcome === 'requeue' ? 'submitted_to_region' : 'region_returned',
      meta: { repair: outcome },
    });
  }
  return (await findProfileById(profile.id)) ?? profile;
}
