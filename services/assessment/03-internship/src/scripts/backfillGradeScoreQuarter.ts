/**
 * Backfill نمرات کل کارورزی به شبکهٔ ربعی سیدا + اسنپ‌شات جدید برای پروفایل‌های اصلاح‌شده.
 *
 * Usage:
 *   npm run backfill:grade-score-quarter -- --dry-run
 *   npm run backfill:grade-score-quarter -- --dry-run --limit=200
 *   npm run backfill:grade-score-quarter -- --apply
 *   npm run backfill:grade-score-quarter -- --apply --limit=50
 *
 * ایمنی:
 * - پیش‌فرض dry-run (بدون --apply چیزی نمی‌نویسد)
 * - اسنپ‌شات‌های قبلی دست‌نخورده؛ فقط version بعدی INSERT می‌شود
 * - فقط continuous_score / final_score / pass_status (+ target_synced_at NULL)
 */
import '../loadEnv.js';
import { pool, query } from '../db/index.js';
import {
  planGradeScoreQuarterFix,
  type GradeScoreQuarterRow,
} from '../lib/classGradeScoreQuarterBackfill.js';
import {
  appendClassGradeEvent,
  insertClassGradeFinalizedSnapshot,
  type ClassGradeProfileRow,
  type ClassStudentGradeRow,
} from '../lib/classGradeRepo.js';
import { isClassGradeFinalLocked } from '../lib/classGradeFlowKeys.js';

type DbGradeRow = ClassStudentGradeRow & {
  workflow_status: string | null;
  school_org_path: string | null;
  course_permission_id: string | null;
  flow_instance_id: string | null;
  academic_year: string | null;
  manager_user_id: string | null;
  profile_extra: Record<string, unknown> | null;
};

function toPlanRow(row: ClassStudentGradeRow): GradeScoreQuarterRow {
  return {
    id: row.id,
    supervisorTech: row.supervisor_tech,
    supervisorReport: row.supervisor_report,
    supervisorAttendance: row.supervisor_attendance,
    workshopTech: row.workshop_tech,
    workshopAttendance: row.workshop_attendance,
    competencyAttained: row.competency_attained,
    continuousScore: row.continuous_score != null ? Number(row.continuous_score) : null,
    finalScore: row.final_score != null ? Number(row.final_score) : null,
    passStatus: row.pass_status,
  };
}

function profileFromJoin(row: DbGradeRow): ClassGradeProfileRow {
  return {
    id: row.profile_id,
    operational_class_id: row.operational_class_id,
    school_org_path: String(row.school_org_path || ''),
    course_permission_id: String(row.course_permission_id || ''),
    academic_year: String(row.academic_year || ''),
    workflow_status: String(row.workflow_status || 'not_started'),
    manager_user_id: row.manager_user_id,
    manager_decision: '',
    manager_comment: '',
    manager_decided_at: null,
    flow_key: null,
    flow_instance_id: row.flow_instance_id,
    current_node: null,
    flow_business_state: null,
    tracking_code: null,
    extra: row.profile_extra && typeof row.profile_extra === 'object' ? row.profile_extra : {},
    supervisor_submit_stored: null,
    workshop_submit_stored: null,
    student_count: 0,
    students_complete_count: 0,
    created_at: '',
    updated_at: '',
  };
}

async function loadCandidateGrades(limit: number): Promise<DbGradeRow[]> {
  const { rows } = await query<DbGradeRow>(
    `SELECT g.*,
            p.workflow_status,
            p.school_org_path,
            p.course_permission_id,
            p.flow_instance_id,
            p.academic_year,
            p.manager_user_id,
            p.extra AS profile_extra
     FROM internship.class_student_grades g
     INNER JOIN internship.class_grade_profiles p ON p.id = g.profile_id
     WHERE g.continuous_score IS NOT NULL OR g.final_score IS NOT NULL
     ORDER BY g.updated_at DESC NULLS LAST, g.id
     LIMIT $1`,
    [limit],
  );
  return rows;
}

async function main() {
  const dryRun = !process.argv.includes('--apply');
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1]) || 5000) : 20000;

  console.log(`[backfill:grade-score-quarter] mode=${dryRun ? 'dry-run' : 'APPLY'} limit=${limit}`);

  const rows = await loadCandidateGrades(limit);
  const plansByProfile = new Map<
    string,
    { profile: ClassGradeProfileRow; plans: NonNullable<ReturnType<typeof planGradeScoreQuarterFix>>[] }
  >();

  let scanned = 0;
  let planned = 0;
  let passFlips = 0;

  for (const row of rows) {
    scanned += 1;
    const plan = planGradeScoreQuarterFix(toPlanRow(row));
    if (!plan) continue;
    planned += 1;
    if (plan.passFlippedToPass) passFlips += 1;
    const existing = plansByProfile.get(row.profile_id);
    if (existing) {
      existing.plans.push(plan);
    } else {
      plansByProfile.set(row.profile_id, {
        profile: profileFromJoin(row),
        plans: [plan],
      });
    }
    console.log(
      JSON.stringify({
        type: 'row_plan',
        profileId: row.profile_id,
        studentUserId: row.student_user_id,
        studentName: row.student_name,
        source: plan.source,
        before: plan.before,
        after: plan.after,
        passFlippedToPass: plan.passFlippedToPass,
      }),
    );
  }

  console.log(
    JSON.stringify({
      type: 'summary_preview',
      scanned,
      rowsToFix: planned,
      profilesAffected: plansByProfile.size,
      passFlippedToPass: passFlips,
      dryRun,
    }),
  );

  if (dryRun) {
    console.log('[backfill:grade-score-quarter] dry-run only — pass --apply to write');
    return;
  }

  if (!planned) {
    console.log('[backfill:grade-score-quarter] nothing to apply');
    return;
  }

  let updatedRows = 0;
  let snapshots = 0;
  let events = 0;

  for (const [profileId, bundle] of plansByProfile) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const plan of bundle.plans) {
        await client.query(
          `UPDATE internship.class_student_grades SET
             continuous_score = $2,
             final_score = $3,
             pass_status = $4,
             target_synced_at = NULL,
             updated_at = NOW()
           WHERE id = $1::uuid`,
          [
            plan.gradeId,
            plan.after.continuousScore,
            plan.after.finalScore,
            plan.after.passStatus,
          ],
        );
        updatedRows += 1;
      }

      const refreshed = await client.query<ClassStudentGradeRow>(
        `SELECT * FROM internship.class_student_grades WHERE profile_id = $1::uuid ORDER BY student_name, student_user_id`,
        [profileId],
      );

      const shouldSnapshot =
        isClassGradeFinalLocked(bundle.profile.workflow_status) ||
        (
          await client.query<{ c: number }>(
            `SELECT COUNT(*)::int AS c FROM internship.class_grade_finalized_snapshots WHERE profile_id = $1::uuid`,
            [profileId],
          )
        ).rows[0]?.c! > 0;

      let snapshotVersion: number | null = null;
      if (shouldSnapshot) {
        snapshotVersion = await insertClassGradeFinalizedSnapshot(
          bundle.profile,
          refreshed.rows,
          'system:score_quarter_backfill',
          client,
          {
            reason: 'score_quarter_backfill',
            fixedRowCount: bundle.plans.length,
            passFlippedToPass: bundle.plans.filter((p) => p.passFlippedToPass).length,
          },
        );
        snapshots += 1;
      }

      await appendClassGradeEvent(
        {
          profileId,
          operationalClassId: bundle.profile.operational_class_id,
          action: 'score_quarter_backfill',
          actorUserId: 'system:score_quarter_backfill',
          actorRole: 'system',
          fromStatus: bundle.profile.workflow_status,
          toStatus: bundle.profile.workflow_status,
          comment: 'اصلاح نمرهٔ کل به شبکهٔ ربعی سیدا',
          meta: {
            fixedRowCount: bundle.plans.length,
            passFlippedToPass: bundle.plans.filter((p) => p.passFlippedToPass).length,
            snapshotVersion,
            plans: bundle.plans.map((p) => ({
              gradeId: p.gradeId,
              source: p.source,
              before: p.before,
              after: p.after,
              passFlippedToPass: p.passFlippedToPass,
            })),
          },
        },
        client,
      );
      events += 1;

      await client.query('COMMIT');
      console.log(
        JSON.stringify({
          type: 'profile_applied',
          profileId,
          fixedRows: bundle.plans.length,
          snapshotVersion,
        }),
      );
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  console.log(
    JSON.stringify({
      type: 'summary_applied',
      updatedRows,
      profilesTouched: plansByProfile.size,
      snapshotsCreated: snapshots,
      eventsCreated: events,
    }),
  );
}

main()
  .catch((err) => {
    console.error('[backfill:grade-score-quarter] failed', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => undefined);
  });
