# State machine — `kms.knowledge.lifecycle.v2`

> SoT: `docs/ai-delivery/kms/WORKFLOW_RUNTIME_CONTRACT.md` v1.0-APPROVED  
> Domain status `BURNED` **وجود ندارد** — علت عملیاتی: `EXPERT_REPLACEMENT_LIMIT_REACHED`.

## نقشه وضعیت → Node

| # | PRD Status | NodeId | پایانی |
|---|---|---|---|
| 1 | DRAFT | `st.draft` | خیر |
| 2 | PENDING_BRANCH | `st.pending_branch` | خیر |
| 3 | UNDER_REVIEW | `st.under_review` (+ seats) | خیر |
| 4 | RETURNED | `st.returned` | خیر |
| 5 | RE_REVIEW | `st.re_review` | خیر |
| 6 | REJECTED | `st.rejected` | بله |
| 7 | PENDING_MERGE | `st.pending_merge` | خیر |
| 8 | MERGED | `st.merged` | بله |
| 9 | PUBLISHED | `st.published` | خیر |
| 10 | EXPIRING | `st.expiring` | خیر |
| 11 | REVIEWING | `st.reviewing` | خیر |
| 12 | ARCHIVED | `st.archived` | بله |
| 13 | BLOCKED | `st.blocked` | بله |
| 14 | RETURN_DEADLINE_EXPIRED | `st.return_deadline_expired` | خیر |
| 15 | AUTO_REJECTED | `st.auto_rejected` | بله |
| 16 | AUTO_BLOCKED_REPORTS | `st.auto_blocked_reports` | بله |
| 17 | COMMERCIAL_PENDING | `st.commercial_pending` | خیر (flag off فاز۱) |

صف‌های عملیاتی (وضعیت دامنه عوض نمی‌شود): `st.km_expert_limit_queue` (UNDER_REVIEW+علت)، `st.km_rereview_queue` (RE_REVIEW)، `st.km_deadline_queue`.

## جدول گذار (§۴.۲ + HITL)

| from_status | event / decision | to_status | actor | EdgeId | side-effect |
|---|---|---|---|---|---|
| DRAFT | SAVE_DRAFT | DRAFT | author | — | persist draft via knowledge-submitted |
| DRAFT | SUBMIT_PROPOSED | PENDING_BRANCH | author | e.submit_proposed_branch | Start/advance instance; mirror |
| DRAFT | SUBMIT_STANDARD | UNDER_REVIEW | author | e.submit_standard | round-entered snapshot+N seats |
| PENDING_BRANCH | APPROVE_BRANCH | UNDER_REVIEW | kms_team_member | e.branch_approve | branch-decided |
| PENDING_BRANCH | REJECT_BRANCH | UNDER_REVIEW | kms_team_member | e.branch_reject_continue | ادامه با شاخه قبلی |
| UNDER_REVIEW | REJECT_FINAL (any) | REJECTED | expert | e.reject_final | cancel sibling timers |
| UNDER_REVIEW | RETURN (any) | RETURNED | expert | e.return | cancel sibling timers |
| UNDER_REVIEW | PROPOSE_MERGE | PENDING_MERGE | expert | e.propose_merge | cancel siblings |
| UNDER_REVIEW | all APPROVE + median | PUBLISHED | system | e.publish_all_approved | publish-applied |
| UNDER_REVIEW | SLA_EXPIRE seat (<max) | UNDER_REVIEW | system | e.replace_expert | expert-replaced؛ N ثابت |
| UNDER_REVIEW | SLA_EXPIRE (≥max) | UNDER_REVIEW + ops | knowledge_manager | — | EXPERT_REPLACEMENT_LIMIT_REACHED؛ بدون BURNED |
| UNDER_REVIEW (ops queue) | MANUAL_ASSIGN_ONE | UNDER_REVIEW | knowledge_manager | — | خارج شمارنده خودکار |
| UNDER_REVIEW (ops queue) | HOLD | UNDER_REVIEW | knowledge_manager | — | بدون تغییر وضعیت دامنه |
| RETURNED | RESUBMIT_CORRECTION | RE_REVIEW | author | e.resubmit | round-entered returner-only |
| RETURNED | CORRECTION_EXPIRED | RETURN_DEADLINE_EXPIRED | JOB-03 | e.correction_expired | |
| RE_REVIEW | APPROVE (returner) | UNDER_REVIEW | expert | e.rereview_to_under | |
| RE_REVIEW | REJECT_FINAL | REJECTED | expert | e.rereview_reject | |
| RE_REVIEW (stuck) | MANUAL_ASSIGN_ONE | RE_REVIEW | knowledge_manager | — | بدون auto-replace؛ خروج از بن‌بست |
| RE_REVIEW (stuck) | HOLD | RE_REVIEW | knowledge_manager | — | اختیاری؛ اجباری نیست |
| PENDING_MERGE | APPLY_MERGE | MERGED | knowledge_manager | e.merge_apply | |
| PUBLISHED | LIFECYCLE_EXPIRING | EXPIRING | JOB-04 | e.lifecycle_expiring | |
| EXPIRING | START_REVIEWING | REVIEWING | knowledge_manager | e.lifecycle_reviewing | |
| REVIEWING | EXTEND | PUBLISHED | knowledge_manager | e.lifecycle_extend | |
| REVIEWING | ARCHIVE | ARCHIVED | knowledge_manager | e.lifecycle_archive | |
| REVIEWING | REPLACE | ARCHIVED | knowledge_manager | e.lifecycle_replace | آرشیو + پیوند دانش جایگزین |
| PUBLISHED | REPORT_BLOCK | BLOCKED | expert/KM | e.report_block | |
| PUBLISHED | AUTO_BLOCK_REPORTS | AUTO_BLOCKED_REPORTS | JOB-05 | e.auto_block_reports | |
| RETURN_DEADLINE_EXPIRED | majority | RE_REVIEW | system | e.majority_rereview | |
| RETURN_DEADLINE_EXPIRED | no majority | AUTO_REJECTED | system | e.majority_auto_reject | |
| RETURN_DEADLINE_EXPIRED | tie/insufficient | RETURN_DEADLINE_EXPIRED | knowledge_manager | e.deadline_to_km | FORCE_* |
| PUBLISHED | ENTER_COMMERCIAL (flag) | COMMERCIAL_PENDING | system | — | فاز۱ خاموش |
| COMMERCIAL_PENDING | COMMERCIAL_DONE | PUBLISHED | knowledge_manager | — | flag-gated |

## زیر‌گراف `st.under_review` (§۴.۴)

1. `enter_under_review` → snapshot Settings (N, sla, warn1/2, maxReplace)؛ seed N=5.
2. spawn N assignment tasks موازی؛ تایمر per-assignment.
3. APPROVE seat → اگر همه APPROVE + median → PUBLISHED.
4. REJECT_FINAL / RETURN / PROPOSE_MERGE از هر seat → لغو تایمرهای خواهر.
5. SLA_EXPIRE: replace اگر شمارنده < max؛ وگرنه علت عملیاتی + صف KM (وضعیت دامنه همان UNDER_REVIEW).
6. Job فقط Event `SLA_WARN_1|SLA_WARN_2|SLA_EXPIRE` می‌فرستد؛ وضعیت دانش را عوض نمی‌کند.

## `RE_REVIEW`

- فقط `returner_expert_id` (PRO-21).
- auto-replace ممنوع.
- عدم پاسخ → صف KM با `MANUAL_ASSIGN_ONE` (نه HOLD اجباری).

## Orphan check

همه ۱۷ وضعیت در جدول بالا به عنوان from یا to آمده‌اند. `COMMERCIAL_PENDING` فقط با flag. هیچ `BURNED` نیست.
