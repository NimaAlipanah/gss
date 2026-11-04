/**
 * resolve registration row from flow callback / notification subject id.
 * Supports UUID registration id, flow instance id, and internship-location::subjectId.
 */
import { parseLocationSubjectId } from './locationFlowKeys.js';
import {
  findByFlowInstanceId,
  findById,
  findByStudentUserId,
} from './locationRegistrationsRepo.js';
import type { LocationRegistrationRow } from './locationRegistrationsRepo.js';

function str(v: unknown): string {
  return String(v ?? '').trim();
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function resolveLocationRegistrationRow(
  subjectId: string | undefined,
  body: Record<string, unknown> = {},
): Promise<LocationRegistrationRow | null> {
  let id = str(subjectId);
  if (!id) id = str(body.registrationId);
  if (!id && body.instanceId) {
    const byInst = await findByFlowInstanceId(str(body.instanceId));
    if (byInst) return byInst;
  }

  if (id) {
    if (UUID_RE.test(id)) {
      const byUuid = await findById(id);
      if (byUuid) return byUuid;
    }
    const parsed = parseLocationSubjectId(id);
    if (parsed) {
      const byStudent = await findByStudentUserId(parsed.studentUserId);
      if (byStudent) return byStudent;
    }
    const byFlow = await findByFlowInstanceId(id);
    if (byFlow) return byFlow;
  }

  if (body.instanceId) {
    return findByFlowInstanceId(str(body.instanceId));
  }
  if (body.studentUserId) {
    return findByStudentUserId(str(body.studentUserId));
  }
  return null;
}
