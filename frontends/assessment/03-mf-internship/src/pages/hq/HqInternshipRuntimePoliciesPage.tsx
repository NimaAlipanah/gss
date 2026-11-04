import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
  Autocomplete,
  Chip,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import RocketLaunchOutlinedIcon from '@mui/icons-material/RocketLaunchOutlined';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';
import PollOutlinedIcon from '@mui/icons-material/PollOutlined';
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import PersonPinCircleOutlinedIcon from '@mui/icons-material/PersonPinCircleOutlined';
import {
  DEFAULT_FLOW_KEY,
  fetchInternshipBaleTemplates,
  fetchInternshipGuides,
  fetchInternshipLaunchPhases,
  fetchInternshipPublishedFlows,
  fetchInternshipRuntimePolicies,
  fetchDailyReportsPolicy,
  fetchCourseSurveyPolicy,
  fetchWorkplaceExperiencesPolicy,
  putDailyReportsPolicy,
  putCourseSurveyPolicy,
  putWorkplaceExperiencesPolicy,
  DEFAULT_DAILY_REPORTS_POLICY,
  DEFAULT_COURSE_SURVEY_POLICY,
  DEFAULT_WORKPLACE_EXPERIENCES_POLICY,
  INTERNSHIP_REVIEW_STAGE_KEYS,
  INTERNSHIP_REVIEW_STAGE_LABELS,
  putInternshipBaleTemplates,
  putInternshipGuides,
  putInternshipLaunchPhases,
  putInternshipRuntimePolicies,
  REVIEW_STAGE_DECISIONS,
  type DailyReportsModulePolicy,
  type CourseSurveyModulePolicy,
  type WorkplaceExperiencesModulePolicy,
  type InternshipBaleMessageTemplatesDocument,
  type InternshipFlowRuntimePolicy,
  type InternshipGuideItem,
  type InternshipGuidesDocument,
  type InternshipLaunchPhasesDocument,
  type InternshipReviewStageGate,
  type InternshipReviewStageKey,
  type InternshipRuntimePoliciesDocument,
  type GuestTeacherAddParams,
  type PublishedFlowSummary,
} from '../../api/hqRuntime';
import { getOrganHierarchy, getOrganNamesByPaths } from '../../api/baseEntity';
import { organTerritoryTitle } from '../../utils/hqOrganUnitDisplay';
import {
  getImpersonationConfig,
  putImpersonationConfig,
  type ImpersonationConfigDto,
} from '../../api/impersonation';
import { navigateLegacyHash } from '../../utils/legacyHashRoute';
import { useInternshipModuleAccess } from '../../hooks/useInternshipModuleAccess';
import { canEditConsentLocationTemplate } from '../../utils/internshipModuleAccess';
import { MODULE_ACCESS_READ_ONLY_MESSAGE_FA } from '../../utils/internshipModuleAccess';
import {
  INTERNSHIP_ROUTE_LABELS_FA,
  internshipRouteIsImplicitChild,
  internshipRouteLabelFa,
  sortInternshipLaunchRoutes,
} from '../../utils/internshipRouteLabels';
import { InternshipLaunchPhasingHelpButton } from './InternshipLaunchRouteHelpDialog';
import { policyWindowRangeErrorFa } from '../../utils/tehranPolicyInstant';
import { PolicyJalaliDateTimeField } from './PolicyJalaliDateTimeField';
import { HqConsentLocationTemplateSection } from './HqConsentLocationTemplateSection';
import { HQ_EMBEDDED_HERO_SX, HQ_EMBEDDED_PAGE_SX, HQ_EMBEDDED_STACK_SX } from './hqEmbeddedLayout';
import { LOCATION_REGISTRATION_FLOW_KEY } from '../../api/flowRuntime';
import {
  fetchHqAnalyticsAccessPolicy,
  putHqAnalyticsAccessPolicy,
  type HqAnalyticsAccessPolicy,
} from '../../api/hqAnalyticsAccess';
import { HqAnalyticsAccessPolicySection } from './HqAnalyticsAccessPolicySection';

const ROLE_LABELS: Record<string, string> = {
  manager: 'مدیر هنرستان',
  region_expert: 'کارشناس منطقه',
  province_expert: 'کارشناس استان',
  hq: 'ستاد',
  student: 'هنرجو',
  supervisor: 'مربی ناظر',
  workshop_expert: 'سرپرست کارگاه',
};

const HQ_ACCORDION_SX = {
  border: 1,
  borderColor: 'divider',
  borderRadius: 2,
  '&:before': { display: 'none' },
} as const;

const KNOWN_ROUTES: Record<string, string[]> = {
  manager: [
    'dashboard', 'timing-permission', 'timing-permission-create', 'timing-approvals',
    'timing-approvals-detail', 'workflows/permit-monitoring', 'workflows/permit-verify', 'requests', 'location-review',
    'classes', 'class-classification', 'class-detail', 'students-directory',
    'hr', 'admin-staff-assignment', 'admin-staff-assignment-form', 'reports-review', 'reports-detail', 'survey-results',
    'grades', 'certificate-issue', 'centers', 'centers-detail', 'centers-experiences-queue', 'experiences-review', 'action-feedback',
  ],
  region_expert: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'admin-staff-region-review',
    'requests',
    'course-approval',
    'certificate-approve',
    'centers',
    'centers-detail',
    'experiences-review',
    'survey-results',
    'reports-list',
    'action-feedback',
  ],
  province_expert: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'requests',
    'course-approval',
    'certificate-approve',
    'centers',
    'centers-detail',
    'experiences-review',
    'survey-results',
    'reports-list',
    'action-feedback',
  ],
  hq: [
    'dashboard',
    'workflows/hq-analytics',
    'workflows/permit-monitoring',
    'workflows/hq-runtime',
    'workflows/hq-impersonate',
    'workflows/hq-role-access',
    'workflows/hq-reset',
    'workflows/hq-users',
    'timing-approvals',
    'timing-approvals-detail',
    'hq-settings',
    'requests',
    'course-approval',
    'certificate-approve',
    'reports-list',
    'survey-results',
    'centers',
    'centers-detail',
    'experiences-review',
    'action-feedback',
  ],
  student: ['dashboard', 'requests', 'location', 'course-experience', 'experiences', 'reports', 'reports-create', 'reports-detail', 'survey', 'centers', 'centers-detail', 'certificate'],
  supervisor: ['dashboard', 'requests', 'my-classes', 'reports-review', 'reports-detail', 'grade-entry', 'survey-results', 'location-verify'],
  workshop_expert: ['dashboard', 'requests', 'my-classes', 'reports-review', 'reports-detail', 'grade-entry', 'survey-results', 'location-verify'],
};

function defaultImpersonation(): ImpersonationConfigDto {
  return {
    enabled: false,
    ttlMinutes: 60,
    allowedActorRoleBranches: [
      'apps.internship.roles.app-manager',
      'apps.pre-register.roles.app-manager',
      'roles.admin',
    ],
    requiredActorOrgPath: 'IR2O2',
  };
}

function defaultPolicy(): InternshipFlowRuntimePolicy {
  return {
    availability: {
      useWindow: false,
      startAt: '',
      endAt: '',
      outsideWindowMessageFa: 'در حال حاضر امکان ثبت یا پیگیری مجوز دوره کارآموزی وجود ندارد.',
    },
    reviewStages: Object.fromEntries(
      INTERNSHIP_REVIEW_STAGE_KEYS.map((k) => [
        k,
        {
          enabled: true,
          disabledMessageFa: '',
          useWindow: false,
          startAt: '',
          endAt: '',
          outsideWindowMessageFa: '',
        } satisfies InternshipReviewStageGate,
      ]),
    ) as InternshipFlowRuntimePolicy['reviewStages'],
  };
}

function SidaGradeExportPolicyFields({
  policy,
  onChange,
}: {
  policy: InternshipFlowRuntimePolicy;
  onChange: (p: InternshipFlowRuntimePolicy) => void;
}) {
  const sida = policy.businessParams?.sidaGradeExport ?? {
    enabled: false,
    groupTypeId: '1',
    schoolScope: 'all' as const,
    schoolLocalIds: [] as string[],
    lockEditingAfterSuccess: true,
  };
  const [schoolCode, setSchoolCode] = useState('');
  const setSida = (patch: Partial<NonNullable<InternshipFlowRuntimePolicy['businessParams']>['sidaGradeExport']>) => {
    onChange({
      ...policy,
      businessParams: {
        ...policy.businessParams,
        sidaGradeExport: { ...sida, schoolLocalIds: [...sida.schoolLocalIds], ...patch },
      },
    });
  };
  const addSchool = () => {
    const code = schoolCode.trim();
    if (!/^\d+$/.test(code) || sida.schoolLocalIds.includes(code)) return;
    setSida({ schoolLocalIds: [...sida.schoolLocalIds, code] });
    setSchoolCode('');
  };

  return (
    <>
      <Divider />
      <Stack spacing={1.25}>
        <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
          ارسال نمره به سیدا
        </Typography>
        <Typography variant="caption" color="text.secondary">
          بعد از تأیید نهایی، مدیر هنرستان با دکمهٔ جدا نمره را به سیدا می‌فرستد. تا وقتی همهٔ هنرجویان
          ثبت نشوند ویرایش موارد ناموفق باز می‌ماند. آدرس سرویس سیدا از env خوانده می‌شود.
        </Typography>
        <FormControlLabel
          control={
            <Switch checked={sida.enabled === true} onChange={(e) => setSida({ enabled: e.target.checked })} />
          }
          label="فعال بودن ارسال نمره به سیدا"
        />
        <TextField
          label="شناسه گروه سیدا (GroupTypeId)"
          size="small"
          value={sida.groupTypeId}
          disabled={!sida.enabled}
          onChange={(e) => setSida({ groupTypeId: e.target.value.replace(/\D/g, '') || '1' })}
          sx={{ maxWidth: 280 }}
        />
        <FormControl size="small" fullWidth disabled={!sida.enabled}>
          <InputLabel>محدوده هنرستان</InputLabel>
          <Select
            label="محدوده هنرستان"
            value={sida.schoolScope}
            onChange={(e) => setSida({ schoolScope: e.target.value as 'all' | 'listed' })}
          >
            <MenuItem value="all">همه هنرستان‌ها</MenuItem>
            <MenuItem value="listed">فقط هنرستان‌های مشخص</MenuItem>
          </Select>
        </FormControl>
        {sida.schoolScope === 'listed' ? (
          <Stack spacing={1}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                label="کد هنرستان"
                size="small"
                value={schoolCode}
                disabled={!sida.enabled}
                onChange={(e) => setSchoolCode(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSchool();
                  }
                }}
                sx={{ maxWidth: 280 }}
              />
              <Button variant="outlined" disabled={!sida.enabled || !schoolCode} onClick={addSchool}>
                افزودن کد
              </Button>
            </Stack>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {sida.schoolLocalIds.map((code) => (
                <Chip
                  key={code}
                  label={code}
                  onDelete={
                    sida.enabled
                      ? () => setSida({ schoolLocalIds: sida.schoolLocalIds.filter((id) => id !== code) })
                      : undefined
                  }
                />
              ))}
            </Box>
            {!sida.schoolLocalIds.length ? (
              <Typography variant="caption" color="text.secondary">
                تا وقتی کدی ثبت نشود، هیچ هنرستانی دکمهٔ ارسال را نمی‌بیند.
              </Typography>
            ) : null}
          </Stack>
        ) : null}
        <FormControlLabel
          control={
            <Switch
              checked={sida.lockEditingAfterSuccess !== false}
              disabled={!sida.enabled}
              onChange={(e) => setSida({ lockEditingAfterSuccess: e.target.checked })}
            />
          }
          label="قفل ویرایش بعد از ثبت موفق همهٔ هنرجویان"
        />
      </Stack>
    </>
  );
}

function FlowPolicyEditor({
  flowKey,
  policy,
  onChange,
}: {
  flowKey: string;
  policy: InternshipFlowRuntimePolicy;
  onChange: (p: InternshipFlowRuntimePolicy) => void;
}) {
  const a = policy.availability ?? defaultPolicy().availability!;
  const avErr = a.useWindow ? policyWindowRangeErrorFa(a.startAt, a.endAt, 'بازهٔ فعال بودن') : null;
  const mon = policy.monitoring ?? {};
  const hourCap = policy.businessParams?.hourCap ?? {
    insideMultiplier: 0.9,
    outsideMultiplier: 1.15,
    individualCap: 146,
    formulaVersion: 'students_inside_x0.9_outside_x1.15',
  };
  const showHourCap = flowKey === 'internship.staff.assignment.v1';
  const showPostApprovalStaffRevision = flowKey === 'internship.staff.assignment.v1';
  const showPostApprovalGradeRevision = flowKey === 'internship.grade.submission.v1';
  const showPostApprovalLocationRevision = flowKey === LOCATION_REGISTRATION_FLOW_KEY;
  const showPostApprovalTimingPermitRevision = flowKey === 'internship.request.approval.v1';
  const showClassificationMutation = flowKey === 'internship.classification.v1';
  const postApprovalRevision = policy.businessParams?.postApprovalRevision ?? {
    enabled: false,
    requireReason: true,
    supersedeCertificates: true,
    allowRevoke: false,
  };
  const classificationMutation = policy.businessParams?.classificationMutation ?? {
    editEnabled: true,
    editWhenGradesFinal: 'roster_allowed' as const,
    deleteEnabled: true,
    deleteMode: 'before_grades_final' as const,
  };
  const showMonitoring =
    flowKey === 'internship.classification.v1' ||
    flowKey === 'internship.staff.assignment.v1' ||
    flowKey === 'internship.request.approval.v1' ||
    flowKey === LOCATION_REGISTRATION_FLOW_KEY;

  const setGate = (key: InternshipReviewStageKey, gate: InternshipReviewStageGate) => {
    onChange({
      ...policy,
      reviewStages: { ...(policy.reviewStages ?? {}), [key]: gate },
    });
  };

  return (
    <Stack spacing={3}>
      <Stack spacing={1.25}>
        <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
          بازهٔ فعال بودن برای ذی‌نفعان
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={a.useWindow === true}
              onChange={(e) => onChange({ ...policy, availability: { ...a, useWindow: e.target.checked } })}
            />
          }
          label="محدود کردن به بازهٔ زمانی"
        />
        {a.useWindow ? (
          <Stack spacing={2}>
            <PolicyJalaliDateTimeField
              label="شروع بازه"
              valueIso={a.startAt ?? ''}
              onIsoChange={(iso) => onChange({ ...policy, availability: { ...a, startAt: iso } })}
            />
            <PolicyJalaliDateTimeField
              label="پایان بازه"
              valueIso={a.endAt ?? ''}
              onIsoChange={(iso) => onChange({ ...policy, availability: { ...a, endAt: iso } })}
              error={avErr ?? undefined}
            />
          </Stack>
        ) : null}
        <TextField
          label="پیام خارج از بازه"
          size="small"
          fullWidth
          multiline
          minRows={2}
          value={a.outsideWindowMessageFa ?? ''}
          onChange={(e) => onChange({ ...policy, availability: { ...a, outsideWindowMessageFa: e.target.value } })}
        />
      </Stack>

      {showMonitoring ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              رصد فرایند
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={mon.enabled !== false}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      monitoring: { ...mon, enabled: e.target.checked },
                    })
                  }
                />
              }
              label="نمایش تب در داشبورد رصد"
            />
            <TextField
              label="برچسب تب رصد"
              size="small"
              fullWidth
              value={mon.tabLabel ?? ''}
              onChange={(e) =>
                onChange({
                  ...policy,
                  monitoring: { ...mon, tabLabel: e.target.value },
                })
              }
            />
            <FormControlLabel
              control={
                <Switch
                  checked={mon.treeEnabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      monitoring: { ...mon, treeEnabled: e.target.checked },
                    })
                  }
                />
              }
              label="درخت وضعیت سرزمینی"
            />
          </Stack>
        </>
      ) : null}

      {showHourCap ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              سقف ساعت تخصیص اداری (داینامیک)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              فرمول: (هنرجوی داخل × ضریب داخل) + (هنرجوی خارج × ضریب خارج). سقف فردی برای هر عامل اداری جداگانه اعمال می‌شود.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                label="ضریب داخل هنرستان"
                size="small"
                type="number"
                inputProps={{ step: 0.01, min: 0 }}
                value={hourCap.insideMultiplier}
                onChange={(e) =>
                  onChange({
                    ...policy,
                    businessParams: {
                      ...policy.businessParams,
                      hourCap: {
                        ...hourCap,
                        insideMultiplier: Number(e.target.value) || 0,
                      },
                    },
                  })
                }
              />
              <TextField
                label="ضریب خارج هنرستان"
                size="small"
                type="number"
                inputProps={{ step: 0.01, min: 0 }}
                value={hourCap.outsideMultiplier}
                onChange={(e) =>
                  onChange({
                    ...policy,
                    businessParams: {
                      ...policy.businessParams,
                      hourCap: {
                        ...hourCap,
                        outsideMultiplier: Number(e.target.value) || 0,
                      },
                    },
                  })
                }
              />
              <TextField
                label="سقف فردی (ساعت)"
                size="small"
                type="number"
                inputProps={{ step: 1, min: 1 }}
                value={hourCap.individualCap}
                onChange={(e) =>
                  onChange({
                    ...policy,
                    businessParams: {
                      ...policy.businessParams,
                      hourCap: {
                        ...hourCap,
                        individualCap: Math.max(1, Math.round(Number(e.target.value) || 1)),
                      },
                    },
                  })
                }
              />
            </Stack>
            <TextField
              label="نسخه فرمول"
              size="small"
              fullWidth
              value={hourCap.formulaVersion}
              onChange={(e) =>
                onChange({
                  ...policy,
                  businessParams: {
                    ...policy.businessParams,
                    hourCap: { ...hourCap, formulaVersion: e.target.value },
                  },
                })
              }
            />
          </Stack>
        </>
      ) : null}

      {showPostApprovalStaffRevision ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              ویرایش تخصیص ساعت پس از تأیید منطقه
            </Typography>
            <Typography variant="caption" color="text.secondary">
              با فعال‌سازی، مدیر می‌تواند پس از تأیید منطقه درخواست ویرایش بدهد. نسخهٔ تأییدشدهٔ قبلی حفظ
              می‌شود و خطوط زنده پاک نمی‌شوند. پس از اصلاح، ارسال دوباره به منطقه لازم است تا نسخهٔ جدید مهر
              شود. گردش‌کار از ابتدا روشن نمی‌شود.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.enabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          enabled: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ ویرایش پس از تأیید منطقه برای مدیر"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.requireReason !== false}
                  disabled={!postApprovalRevision.enabled}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          requireReason: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="الزام ثبت علت درخواست ویرایش"
            />
          </Stack>
        </>
      ) : null}

      {showPostApprovalGradeRevision ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              ویرایش نمرات پس از تأیید نهایی
            </Typography>
            <Typography variant="caption" color="text.secondary">
              با فعال‌سازی، مدیر مدرسه می‌تواند بعد از تأیید نهایی نمرات را اصلاح و دوباره ثبت نهایی کند.
              نسخهٔ قبلی نمرات برای سابقه حفظ می‌شود. گواهی‌های صادرشده (در صورت وجود) باطل و پس از تأیید
              مجدد قابل صدور خواهند بود.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.enabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          enabled: e.target.checked,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ ویرایش پس از تأیید نهایی برای مدیر"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.requireReason !== false}
                  disabled={!postApprovalRevision.enabled}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          requireReason: e.target.checked,
                        },
                      },
                    })
                  }
                />
              }
              label="الزام ثبت علت درخواست ویرایش"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.supersedeCertificates !== false}
                  disabled={!postApprovalRevision.enabled}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          supersedeCertificates: e.target.checked,
                        },
                      },
                    })
                  }
                />
              }
              label="باطل کردن گواهی‌های صادرشده هنگام ویرایش (پیشنهادی)"
            />
          </Stack>
          <SidaGradeExportPolicyFields policy={policy} onChange={onChange} />
        </>
      ) : null}

      {showPostApprovalLocationRevision ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              ویرایش محل پس از تأیید
            </Typography>
            <Typography variant="caption" color="text.secondary">
              با فعال‌سازی، مدیر می‌تواند محل تأییدشده را (جزئیات یا داخل/خارج) ویرایش کند؛ ذخیره همان‌جا
              نهایی است. نسخهٔ قبلی برای سابقه نگه داشته می‌شود. اگر نمرات کلاس نهایی شده باشد، ویرایش
              مسدود می‌ماند.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.enabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          enabled: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ ویرایش محل پس از تأیید برای مدیر"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.requireReason !== false}
                  disabled={!postApprovalRevision.enabled}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          requireReason: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="الزام ثبت علت ویرایش"
            />
          </Stack>
        </>
      ) : null}

      {showPostApprovalTimingPermitRevision ? (
        <>
          <Divider />
          <Stack spacing={1.25}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              ویرایش و حذف پس از اتمام مجوز
            </Typography>
            <Typography variant="caption" color="text.secondary">
              با فعال‌سازی، مدیر می‌تواند پس از اتمام موفق فرایند مجوز، درخواست ویرایش (بازگشایی برای
              ارسال مجدد) یا حذف/ابطال بدهد. محدودیت‌های کلاس‌بندی، تخصیص ساعت و نمره همچنان روی سرور
              اعمال می‌شود.
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.enabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          enabled: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ ویرایش پس از اتمام برای مدیر"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.allowRevoke === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          allowRevoke: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ حذف/ابطال پس از اتمام برای مدیر"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={postApprovalRevision.requireReason !== false}
                  disabled={
                    !postApprovalRevision.enabled && postApprovalRevision.allowRevoke !== true
                  }
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        postApprovalRevision: {
                          ...postApprovalRevision,
                          requireReason: e.target.checked,
                          supersedeCertificates: false,
                        },
                      },
                    })
                  }
                />
              }
              label="الزام ثبت علت برای ویرایش/حذف"
            />
          </Stack>
        </>
      ) : null}

      {showClassificationMutation ? (
        <>
          <Divider />
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
              ویرایش و حذف کلاس‌بندی پس از تکمیل
            </Typography>
            <Typography variant="caption" color="text.secondary" component="div">
              این تنظیمات فقط برای کلاس‌های تکمیل‌شده اعمال می‌شود. پیش‌نویس همچنان قابل ادامه و حذف است
              مگر اینکه حذف کلاً غیرفعال شده باشد. فلو کلاس‌بندی دوباره روشن نمی‌شود؛ ویرایش روی
              رکورد دامنه انجام می‌شود.
            </Typography>

            <FormControlLabel
              control={
                <Switch
                  checked={classificationMutation.editEnabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        classificationMutation: {
                          ...classificationMutation,
                          editEnabled: e.target.checked,
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ ویرایش کلاس تکمیل‌شده برای مدیر"
            />

            <FormControl fullWidth size="small" disabled={!classificationMutation.editEnabled}>
              <InputLabel id="class-edit-when-grades-final-label">
                رفتار ویرایش وقتی نمره نهایی شده
              </InputLabel>
              <Select
                labelId="class-edit-when-grades-final-label"
                label="رفتار ویرایش وقتی نمره نهایی شده"
                value={classificationMutation.editWhenGradesFinal}
                onChange={(e) =>
                  onChange({
                    ...policy,
                    businessParams: {
                      ...policy.businessParams,
                      classificationMutation: {
                        ...classificationMutation,
                        editWhenGradesFinal: e.target.value as
                          | 'blocked'
                          | 'meta_only'
                          | 'roster_allowed',
                      },
                    },
                  })
                }
              >
                <MenuItem value="blocked">مسدود — هیچ ویرایشی بعد از تأیید نهایی نمره</MenuItem>
                <MenuItem value="meta_only">فقط نام کلاس و هنرآموز (هنرجو قفل)</MenuItem>
                <MenuItem value="roster_allowed">
                  نام، هنرآموز و هنرجو — با باطل شدن خروجی نمره تا تأیید مجدد
                </MenuItem>
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">
              {classificationMutation.editWhenGradesFinal === 'blocked'
                ? 'بعد از تأیید نهایی نمره، دکمهٔ ویرایش کلاس در مدرسه دیده نمی‌شود و سرور هم رد می‌کند.'
                : classificationMutation.editWhenGradesFinal === 'meta_only'
                  ? 'تغییر فهرست هنرجو بعد از نمره نهایی رد می‌شود؛ نام و هنرآموز مجاز می‌ماند.'
                  : 'تغییر هنرجو بعد از نمره نهایی مجاز است؛ نمرهٔ نهایی و تارگت تا تأیید مجدد معتبر نیستند و تخصیص عوامل در صورت تغییر تعداد هنرجو نیازمند بازبینی سقف ساعت است.'}
            </Typography>

            <Divider flexItem sx={{ my: 0.5 }} />

            <FormControlLabel
              control={
                <Switch
                  checked={classificationMutation.deleteEnabled === true}
                  onChange={(e) =>
                    onChange({
                      ...policy,
                      businessParams: {
                        ...policy.businessParams,
                        classificationMutation: {
                          ...classificationMutation,
                          deleteEnabled: e.target.checked,
                          deleteMode: e.target.checked
                            ? classificationMutation.deleteMode === 'never'
                              ? 'before_grades_final'
                              : classificationMutation.deleteMode
                            : 'never',
                        },
                      },
                    })
                  }
                />
              }
              label="اجازهٔ حذف کلاس برای مدیر"
            />

            <FormControl
              fullWidth
              size="small"
              disabled={!classificationMutation.deleteEnabled}
            >
              <InputLabel id="class-delete-mode-label">محدودهٔ حذف</InputLabel>
              <Select
                labelId="class-delete-mode-label"
                label="محدودهٔ حذف"
                value={
                  classificationMutation.deleteEnabled
                    ? classificationMutation.deleteMode === 'never'
                      ? 'before_grades_final'
                      : classificationMutation.deleteMode
                    : 'never'
                }
                onChange={(e) =>
                  onChange({
                    ...policy,
                    businessParams: {
                      ...policy.businessParams,
                      classificationMutation: {
                        ...classificationMutation,
                        deleteMode: e.target.value as 'never' | 'draft_only' | 'before_grades_final',
                        deleteEnabled: e.target.value !== 'never',
                      },
                    },
                  })
                }
              >
                <MenuItem value="never">بدون حذف</MenuItem>
                <MenuItem value="draft_only">فقط پیش‌نویس (کلاس تکمیل‌شده حذف نشود)</MenuItem>
                <MenuItem value="before_grades_final">
                  پیش‌نویس و کلاس تکمیل‌شده تا قبل از تأیید نهایی نمره
                </MenuItem>
              </Select>
            </FormControl>
            <Typography variant="caption" color="text.secondary">
              اگر نمرهٔ کلاس تأیید نهایی شده باشد، حذف در حالت «تا قبل از تأیید نهایی نمره» روی سرور
              رد می‌شود. حالت «فقط پیش‌نویس» کلاس تکمیل‌شده را اصلاً قابل حذف نمی‌کند.
            </Typography>
          </Stack>
        </>
      ) : null}

      <Divider />

      <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
        کارتابل تایید / ثبت (پرسنل و مدیر)
      </Typography>
      {INTERNSHIP_REVIEW_STAGE_KEYS.map((key) => {
        const gate: InternshipReviewStageGate = {
          enabled: true,
          useWindow: false,
          ...(policy.reviewStages?.[key] ?? {}),
        };
        const wErr = gate.useWindow
          ? policyWindowRangeErrorFa(gate.startAt, gate.endAt, INTERNSHIP_REVIEW_STAGE_LABELS[key])
          : null;
        const allIds = REVIEW_STAGE_DECISIONS.map((d) => d.id);
        const unrestricted = !gate.allowedDecisions?.length;
        return (
          <Paper key={key} variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              {INTERNSHIP_REVIEW_STAGE_LABELS[key]}
            </Typography>
            <Stack spacing={1.25}>
              <FormControlLabel
                control={
                  <Switch
                    checked={gate.enabled !== false}
                    onChange={(e) => setGate(key, { ...gate, enabled: e.target.checked })}
                  />
                }
                label="مجاز بودن اقدام"
              />
              <TextField
                label="پیام غیرفعال بودن"
                size="small"
                fullWidth
                value={gate.disabledMessageFa ?? ''}
                onChange={(e) => setGate(key, { ...gate, disabledMessageFa: e.target.value })}
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={gate.useWindow === true}
                    onChange={(e) => setGate(key, { ...gate, useWindow: e.target.checked })}
                  />
                }
                label="محدودیت بازهٔ زمانی"
              />
              {gate.useWindow ? (
                <>
                  <PolicyJalaliDateTimeField
                    label="شروع"
                    valueIso={gate.startAt ?? ''}
                    onIsoChange={(iso) => setGate(key, { ...gate, startAt: iso })}
                  />
                  <PolicyJalaliDateTimeField
                    label="پایان"
                    valueIso={gate.endAt ?? ''}
                    onIsoChange={(iso) => setGate(key, { ...gate, endAt: iso })}
                    error={wErr ?? undefined}
                  />
                </>
              ) : null}
              <FormGroup>
                {REVIEW_STAGE_DECISIONS.map((d) => (
                  <FormControlLabel
                    key={d.id}
                    control={
                      <Checkbox
                        size="small"
                        checked={unrestricted || (gate.allowedDecisions ?? []).includes(d.id)}
                        onChange={(e) => {
                          const cur = unrestricted ? [...allIds] : [...(gate.allowedDecisions ?? [])];
                          const set = new Set(cur);
                          if (e.target.checked) set.add(d.id);
                          else set.delete(d.id);
                          const allowed = [...set];
                          setGate(key, {
                            ...gate,
                            allowedDecisions: allowed.length >= allIds.length ? undefined : allowed,
                          });
                        }}
                      />
                    }
                    label={d.label}
                  />
                ))}
              </FormGroup>
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}

type GuestStudentAddUi = NonNullable<
  NonNullable<InternshipFlowRuntimePolicy['businessParams']>['guestStudentAdd']
>;

const DEFAULT_GUEST_STUDENT_ADD_UI: GuestStudentAddUi = {
  enabled: false,
  removalEnabled: false,
  geographicScope: 'nationwide',
  originExport: { mode: 'allow_all', paths: [] },
  hostImport: { mode: 'allow_all', paths: [] },
};

type GuestTeacherAddUi = GuestTeacherAddParams;
type GuestOrganOption = { path: string; name: string };
const COUNTRY_ORG_PARENT = 'IR2O2';
const DEFAULT_GUEST_TEACHER_ADD_UI: GuestTeacherAddUi = {
  enabled: false,
  removalEnabled: false,
  geographicScope: 'nationwide',
  originExport: { mode: 'allow_all', paths: [] },
  hostImport: { mode: 'allow_all', paths: [] },
};

type ManagerCadreGrantUi = {
  enabled: boolean;
  allowEducational: boolean;
  allowAdministrative: boolean;
  removalEnabled?: boolean;
};

const DEFAULT_MANAGER_CADRE_GRANT_UI: ManagerCadreGrantUi = {
  enabled: false,
  allowEducational: true,
  allowAdministrative: true,
  removalEnabled: false,
};

function ManagerCadreGrantPolicyEditor({
  value,
  onChange,
}: {
  value?: ManagerCadreGrantUi;
  onChange: (next: ManagerCadreGrantUi) => void;
}) {
  const current: ManagerCadreGrantUi = {
    ...DEFAULT_MANAGER_CADRE_GRANT_UI,
    ...(value || {}),
  };
  const set = (patch: Partial<ManagerCadreGrantUi>) => {
    const next: ManagerCadreGrantUi = { ...current, ...patch };
    if (next.enabled && !next.allowEducational && !next.allowAdministrative) {
      next.allowEducational = true;
      next.allowAdministrative = true;
    }
    onChange(next);
  };

  return (
    <Stack spacing={1.5}>
      <Alert severity="info">
        مدیر هنرستان می‌تواند شخصی را که هم در پایگاه اشخاص و هم در ابلاغ HRM هست، ولی به‌خاطر ناقص بودن داده در فهرست همین هنرستان دیده نمی‌شود، دستی به نیروی انسانی مدرسه اضافه کند. اگر آن شخص کلاس فعال کارورزی داشته باشد، افزودن رد می‌شود. داشتن ساعت عامل اداری در هنرستان دیگر (مدرسهٔ اصلی یا ضمیمه) مانع افزودن نیست؛ سقف ساعت هر فرد هنگام تخصیص مثل بقیه اعمال می‌شود. تا وقتی افزودن خاموش باشد، دکمهٔ افزودن در نیروی انسانی دیده نمی‌شود. حذف از فهرست جدا است و تا وقتی سوئیچ حذف خاموش باشد، دکمهٔ حذف دیده نمی‌شود.
      </Alert>
      <FormControlLabel
        control={
          <Switch
            checked={current.enabled === true}
            onChange={(_, checked) => set({ enabled: checked })}
          />
        }
        label="فعال بودن افزودن دستی نیروی انسانی"
      />
      <FormControlLabel
        control={
          <Switch
            checked={current.removalEnabled === true}
            onChange={(_, checked) => set({ removalEnabled: checked })}
          />
        }
        label="فعال بودن حذف نیروی انسانی دستی"
      />
      <FormGroup>
        <FormControlLabel
          disabled={!current.enabled}
          control={
            <Checkbox
              checked={current.allowEducational === true}
              onChange={(_, checked) => set({ allowEducational: checked })}
            />
          }
          label="پرسنل آموزشی (هنرآموز یا استادکار)"
        />
        <FormControlLabel
          disabled={!current.enabled}
          control={
            <Checkbox
              checked={current.allowAdministrative === true}
              onChange={(_, checked) => set({ allowAdministrative: checked })}
            />
          }
          label="عامل اداری"
        />
      </FormGroup>
    </Stack>
  );
}

function mapHierarchyItems(
  data: Awaited<ReturnType<typeof getOrganHierarchy>>,
): GuestOrganOption[] {
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .map((item) => {
      const path = String(item.path || '').trim();
      const name = organTerritoryTitle(item.name, path);
      return path ? { path, name } : null;
    })
    .filter((row): row is GuestOrganOption => Boolean(row));
}

function GuestTerritoryPathListEditor({
  paths,
  onChange,
  disabled,
  helperText,
}: {
  paths: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  helperText?: string;
}) {
  const [provinces, setProvinces] = useState<GuestOrganOption[]>([]);
  const [regions, setRegions] = useState<GuestOrganOption[]>([]);
  const [province, setProvince] = useState<GuestOrganOption | null>(null);
  const [region, setRegion] = useState<GuestOrganOption | null>(null);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [pathLabels, setPathLabels] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    setLoadingProvinces(true);
    void getOrganHierarchy(COUNTRY_ORG_PARENT)
      .then((data) => {
        if (!cancelled) setProvinces(mapHierarchyItems(data));
      })
      .finally(() => {
        if (!cancelled) setLoadingProvinces(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const provincePath = province?.path || '';
    setRegion(null);
    setRegions([]);
    if (!provincePath) return;
    setLoadingRegions(true);
    void getOrganHierarchy(provincePath)
      .then((data) => {
        if (!cancelled) setRegions(mapHierarchyItems(data));
      })
      .finally(() => {
        if (!cancelled) setLoadingRegions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [province?.path]);

  useEffect(() => {
    let cancelled = false;
    const uniq = [...new Set(paths.map((p) => String(p || '').trim()).filter(Boolean))];
    if (!uniq.length) {
      setPathLabels({});
      return;
    }
    void getOrganNamesByPaths(uniq).then((names) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const path of uniq) {
        next[path] = organTerritoryTitle(names[path] || '', path);
      }
      setPathLabels(next);
    });
    return () => {
      cancelled = true;
    };
  }, [paths]);

  const addPath = (opt: GuestOrganOption | null) => {
    const path = String(opt?.path || '').trim();
    if (!path || paths.includes(path)) return;
    onChange([...paths, path]);
    setPathLabels((prev) => ({
      ...prev,
      [path]: organTerritoryTitle(opt?.name, path),
    }));
  };

  const removePath = (path: string) => {
    onChange(paths.filter((p) => p !== path));
  };

  const chipLabel = (path: string) => {
    const label = String(pathLabels[path] || '').trim();
    if (label && !/^IR2O2/i.test(label)) return label;
    return 'واحد سازمانی';
  };

  return (
    <Stack spacing={1.25}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
        <Autocomplete
          size="small"
          sx={{ flex: 1, minWidth: 200 }}
          options={provinces}
          loading={loadingProvinces}
          disabled={disabled}
          value={province}
          onChange={(_e, value) => setProvince(value)}
          getOptionLabel={(o) => o.name}
          isOptionEqualToValue={(a, b) => a.path === b.path}
          renderInput={(params) => <TextField {...params} label="استان" />}
        />
        <Autocomplete
          size="small"
          sx={{ flex: 1, minWidth: 200 }}
          options={regions}
          loading={loadingRegions}
          disabled={disabled || !province}
          value={region}
          onChange={(_e, value) => setRegion(value)}
          getOptionLabel={(o) => o.name}
          isOptionEqualToValue={(a, b) => a.path === b.path}
          renderInput={(params) => (
            <TextField
              {...params}
              label="منطقه (اختیاری)"
              helperText={province ? 'خالی = کل استان' : 'ابتدا استان را انتخاب کنید'}
            />
          )}
        />
        <Stack direction="row" spacing={1} sx={{ flexShrink: 0, pt: { sm: 0.25 } }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddOutlinedIcon />}
            disabled={disabled || !province}
            onClick={() => addPath(region || province)}
          >
            {region ? 'افزودن منطقه' : 'افزودن استان'}
          </Button>
        </Stack>
      </Stack>
      {paths.length ? (
        <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap>
          {paths.map((path) => (
            <Chip
              key={path}
              size="small"
              label={chipLabel(path)}
              onDelete={disabled ? undefined : () => removePath(path)}
              variant="outlined"
            />
          ))}
        </Stack>
      ) : (
        <Typography variant="caption" color="text.secondary">
          هنوز استان یا منطقه‌ای به لیست اضافه نشده است.
        </Typography>
      )}
      {helperText ? (
        <Typography variant="caption" color="text.secondary">
          {helperText}
        </Typography>
      ) : null}
    </Stack>
  );
}

function GuestTeacherPolicyEditor({
  value,
  onChange,
}: {
  value?: GuestTeacherAddUi;
  onChange: (next: GuestTeacherAddUi) => void;
}) {
  const guestTeacherAdd: GuestTeacherAddUi = {
    ...DEFAULT_GUEST_TEACHER_ADD_UI,
    ...(value || {}),
    originExport: {
      ...DEFAULT_GUEST_TEACHER_ADD_UI.originExport,
      ...(value?.originExport || {}),
      paths: [...(value?.originExport?.paths || [])],
    },
    hostImport: {
      ...DEFAULT_GUEST_TEACHER_ADD_UI.hostImport,
      ...(value?.hostImport || {}),
      paths: [...(value?.hostImport?.paths || [])],
    },
  };

  const setGuestTeacherAdd = (patch: Partial<GuestTeacherAddUi>) => {
    onChange({
      enabled: guestTeacherAdd.enabled === true,
      removalEnabled: guestTeacherAdd.removalEnabled === true,
      geographicScope: guestTeacherAdd.geographicScope || 'nationwide',
      originExport: {
        mode: guestTeacherAdd.originExport?.mode || 'allow_all',
        paths: [...(guestTeacherAdd.originExport?.paths || [])],
      },
      hostImport: {
        mode: guestTeacherAdd.hostImport?.mode || 'allow_all',
        paths: [...(guestTeacherAdd.hostImport?.paths || [])],
      },
      ...patch,
    });
  };

  return (
    <Stack spacing={1.25}>
      <Typography variant="body2" color="text.secondary">
        مدیر هنرستان می‌تواند با استعلام کد ملی، هنرآموز یا استادکار مهمان اضافه کند. محدودیت فاصله
        جغرافیایی و لیست استان/منطقه برای صدور (مبدأ) و پذیرش (مقصد) از اینجا تنظیم می‌شود. حذف از
        فهرست میزبان جدا از افزودن است؛ تا وقتی سوئیچ حذف خاموش باشد، دکمهٔ حذف برای مدیر دیده
        نمی‌شود. ذخیره با دکمهٔ بالای صفحه اعمال می‌شود.
      </Typography>
      <FormControlLabel
        control={
          <Switch
            checked={guestTeacherAdd.enabled === true}
            onChange={(e) => setGuestTeacherAdd({ enabled: e.target.checked })}
          />
        }
        label="فعال‌سازی افزودن هنرآموز مهمان برای مدیر"
      />
      <FormControlLabel
        control={
          <Switch
            checked={guestTeacherAdd.removalEnabled === true}
            onChange={(e) => setGuestTeacherAdd({ removalEnabled: e.target.checked })}
          />
        }
        label="فعال بودن حذف هنرآموز مهمان"
      />
      <FormControl size="small" fullWidth disabled={!guestTeacherAdd.enabled}>
        <InputLabel>حداکثر فاصله مبدأ و مقصد</InputLabel>
        <Select
          label="حداکثر فاصله مبدأ و مقصد"
          value={guestTeacherAdd.geographicScope || 'nationwide'}
          onChange={(e) =>
            setGuestTeacherAdd({
              geographicScope: e.target.value as GuestTeacherAddUi['geographicScope'],
            })
          }
        >
          <MenuItem value="same_region">فقط داخل همان منطقه</MenuItem>
          <MenuItem value="same_province">فقط داخل همان استان</MenuItem>
          <MenuItem value="nationwide">سراسر کشور</MenuItem>
        </Select>
      </FormControl>
      <Typography variant="body2" fontWeight={700} sx={{ pt: 0.5 }}>
        صدور مهمان از هنرستان مبدأ
      </Typography>
      <FormControl size="small" fullWidth disabled={!guestTeacherAdd.enabled}>
        <InputLabel>قاعدهٔ صدور</InputLabel>
        <Select
          label="قاعدهٔ صدور"
          value={guestTeacherAdd.originExport?.mode || 'allow_all'}
          onChange={(e) =>
            setGuestTeacherAdd({
              originExport: {
                mode: e.target.value as GuestTeacherAddUi['originExport']['mode'],
                paths: guestTeacherAdd.originExport?.paths || [],
              },
            })
          }
        >
          <MenuItem value="allow_all">همه استان‌ها و مناطق مجاز</MenuItem>
          <MenuItem value="deny_all">هیچ‌کس مجاز به صدور نیست</MenuItem>
          <MenuItem value="allow_list">فقط استان‌ها و مناطق لیست مجاز</MenuItem>
          <MenuItem value="deny_list">همه به‌جز استان‌ها و مناطق لیست</MenuItem>
        </Select>
      </FormControl>
      {(guestTeacherAdd.originExport?.mode === 'allow_list' ||
        guestTeacherAdd.originExport?.mode === 'deny_list') && (
        <GuestTerritoryPathListEditor
          disabled={!guestTeacherAdd.enabled}
          paths={guestTeacherAdd.originExport?.paths || []}
          onChange={(nextPaths) =>
            setGuestTeacherAdd({
              originExport: {
                mode: guestTeacherAdd.originExport?.mode || 'allow_list',
                paths: nextPaths,
              },
            })
          }
          helperText="استان یا منطقهٔ مبدأ هنرآموز را انتخاب کنید."
        />
      )}
      <Typography variant="body2" fontWeight={700} sx={{ pt: 0.5 }}>
        پذیرش مهمان در هنرستان مقصد
      </Typography>
      <FormControl size="small" fullWidth disabled={!guestTeacherAdd.enabled}>
        <InputLabel>قاعدهٔ پذیرش</InputLabel>
        <Select
          label="قاعدهٔ پذیرش"
          value={guestTeacherAdd.hostImport?.mode || 'allow_all'}
          onChange={(e) =>
            setGuestTeacherAdd({
              hostImport: {
                mode: e.target.value as GuestTeacherAddUi['hostImport']['mode'],
                paths: guestTeacherAdd.hostImport?.paths || [],
              },
            })
          }
        >
          <MenuItem value="allow_all">همه استان‌ها و مناطق مجاز</MenuItem>
          <MenuItem value="deny_all">هیچ‌کس مجاز به پذیرش نیست</MenuItem>
          <MenuItem value="allow_list">فقط استان‌ها و مناطق لیست مجاز</MenuItem>
          <MenuItem value="deny_list">همه به‌جز استان‌ها و مناطق لیست</MenuItem>
        </Select>
      </FormControl>
      {(guestTeacherAdd.hostImport?.mode === 'allow_list' ||
        guestTeacherAdd.hostImport?.mode === 'deny_list') && (
        <GuestTerritoryPathListEditor
          disabled={!guestTeacherAdd.enabled}
          paths={guestTeacherAdd.hostImport?.paths || []}
          onChange={(nextPaths) =>
            setGuestTeacherAdd({
              hostImport: {
                mode: guestTeacherAdd.hostImport?.mode || 'allow_list',
                paths: nextPaths,
              },
            })
          }
          helperText="هنرستان مقصد باید زیر یکی از استان‌ها یا مناطق انتخاب‌شده باشد."
        />
      )}
    </Stack>
  );
}

function GuestStudentPolicyEditor({
  value,
  onChange,
}: {
  value: GuestStudentAddUi;
  onChange: (next: GuestStudentAddUi) => void;
}) {
  const guestStudentAdd = {
    ...DEFAULT_GUEST_STUDENT_ADD_UI,
    ...value,
    originExport: {
      ...DEFAULT_GUEST_STUDENT_ADD_UI.originExport!,
      ...(value.originExport || {}),
      paths: [...(value.originExport?.paths || [])],
    },
    hostImport: {
      ...DEFAULT_GUEST_STUDENT_ADD_UI.hostImport!,
      ...(value.hostImport || {}),
      paths: [...(value.hostImport?.paths || [])],
    },
  };

  const setGuestStudentAdd = (patch: Partial<GuestStudentAddUi>) => {
    onChange({
      enabled: guestStudentAdd.enabled === true,
      removalEnabled: guestStudentAdd.removalEnabled === true,
      geographicScope: guestStudentAdd.geographicScope || 'nationwide',
      originExport: {
        mode: guestStudentAdd.originExport?.mode || 'allow_all',
        paths: [...(guestStudentAdd.originExport?.paths || [])],
      },
      hostImport: {
        mode: guestStudentAdd.hostImport?.mode || 'allow_all',
        paths: [...(guestStudentAdd.hostImport?.paths || [])],
      },
      ...patch,
    });
  };

  return (
    <Stack spacing={1.25}>
      <Typography variant="body2" color="text.secondary">
        مدیر هنرستان می‌تواند با استعلام کد ملی، هنرجوی مهمان کارورزی اضافه کند. محدودیت فاصله
        جغرافیایی و لیست استان/منطقه برای صدور (مبدأ) و پذیرش (مقصد) از اینجا با انتخاب سلسله‌مراتبی
        تنظیم می‌شود. حذف از فهرست میزبان جدا از افزودن است؛ تا وقتی سوئیچ حذف خاموش باشد، دکمهٔ حذف
        برای مدیر دیده نمی‌شود. ذخیره با دکمهٔ بالای صفحه اعمال می‌شود.
      </Typography>
      <FormControlLabel
        control={
          <Switch
            checked={guestStudentAdd.enabled === true}
            onChange={(e) => setGuestStudentAdd({ enabled: e.target.checked })}
          />
        }
        label="فعال‌سازی افزودن هنرجوی مهمان برای مدیر"
      />
      <FormControlLabel
        control={
          <Switch
            checked={guestStudentAdd.removalEnabled === true}
            onChange={(e) => setGuestStudentAdd({ removalEnabled: e.target.checked })}
          />
        }
        label="فعال بودن حذف هنرجوی مهمان"
      />
      <FormControl size="small" fullWidth disabled={!guestStudentAdd.enabled}>
        <InputLabel>حداکثر فاصله مبدأ و مقصد</InputLabel>
        <Select
          label="حداکثر فاصله مبدأ و مقصد"
          value={guestStudentAdd.geographicScope || 'nationwide'}
          onChange={(e) =>
            setGuestStudentAdd({
              geographicScope: e.target.value as 'same_region' | 'same_province' | 'nationwide',
            })
          }
        >
          <MenuItem value="same_region">فقط داخل همان منطقه</MenuItem>
          <MenuItem value="same_province">فقط داخل همان استان</MenuItem>
          <MenuItem value="nationwide">سراسر کشور</MenuItem>
        </Select>
      </FormControl>
      <Typography variant="body2" fontWeight={700} sx={{ pt: 0.5 }}>
        صدور مهمان از هنرستان مبدأ
      </Typography>
      <FormControl size="small" fullWidth disabled={!guestStudentAdd.enabled}>
        <InputLabel>قاعدهٔ صدور</InputLabel>
        <Select
          label="قاعدهٔ صدور"
          value={guestStudentAdd.originExport?.mode || 'allow_all'}
          onChange={(e) =>
            setGuestStudentAdd({
              originExport: {
                mode: e.target.value as 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list',
                paths: guestStudentAdd.originExport?.paths || [],
              },
            })
          }
        >
          <MenuItem value="allow_all">همه استان‌ها/مناطق مجاز</MenuItem>
          <MenuItem value="deny_all">هیچ‌کس مجاز به صدور نیست</MenuItem>
          <MenuItem value="allow_list">فقط استان‌ها/مناطق لیست مجاز</MenuItem>
          <MenuItem value="deny_list">همه به‌جز استان‌ها/مناطق لیست</MenuItem>
        </Select>
      </FormControl>
      {(guestStudentAdd.originExport?.mode === 'allow_list' ||
        guestStudentAdd.originExport?.mode === 'deny_list') && (
        <GuestTerritoryPathListEditor
          disabled={!guestStudentAdd.enabled}
          paths={guestStudentAdd.originExport?.paths || []}
          onChange={(nextPaths) =>
            setGuestStudentAdd({
              originExport: {
                mode: guestStudentAdd.originExport?.mode || 'allow_list',
                paths: nextPaths,
              },
            })
          }
          helperText="استان یا منطقهٔ مبدأ هنرجو را از فهرست انتخاب کنید؛ نیازی به وارد کردن کد سازمانی نیست."
        />
      )}
      <Typography variant="body2" fontWeight={700} sx={{ pt: 0.5 }}>
        پذیرش مهمان در هنرستان مقصد
      </Typography>
      <FormControl size="small" fullWidth disabled={!guestStudentAdd.enabled}>
        <InputLabel>قاعدهٔ پذیرش</InputLabel>
        <Select
          label="قاعدهٔ پذیرش"
          value={guestStudentAdd.hostImport?.mode || 'allow_all'}
          onChange={(e) =>
            setGuestStudentAdd({
              hostImport: {
                mode: e.target.value as 'allow_all' | 'deny_all' | 'allow_list' | 'deny_list',
                paths: guestStudentAdd.hostImport?.paths || [],
              },
            })
          }
        >
          <MenuItem value="allow_all">همه استان‌ها/مناطق مجاز</MenuItem>
          <MenuItem value="deny_all">هیچ‌کس مجاز به پذیرش نیست</MenuItem>
          <MenuItem value="allow_list">فقط استان‌ها/مناطق لیست مجاز</MenuItem>
          <MenuItem value="deny_list">همه به‌جز استان‌ها/مناطق لیست</MenuItem>
        </Select>
      </FormControl>
      {(guestStudentAdd.hostImport?.mode === 'allow_list' ||
        guestStudentAdd.hostImport?.mode === 'deny_list') && (
        <GuestTerritoryPathListEditor
          disabled={!guestStudentAdd.enabled}
          paths={guestStudentAdd.hostImport?.paths || []}
          onChange={(nextPaths) =>
            setGuestStudentAdd({
              hostImport: {
                mode: guestStudentAdd.hostImport?.mode || 'allow_list',
                paths: nextPaths,
              },
            })
          }
          helperText="هنرستان مقصد باید زیر یکی از استان‌ها یا مناطق انتخاب‌شده باشد."
        />
      )}
    </Stack>
  );
}

export function HqInternshipRuntimePoliciesPage() {
  const theme = useTheme();
  const { canWrite, effectiveRoles } = useInternshipModuleAccess();
  const canEditRuntime = canWrite('hq_runtime');
  const canEditConsentTemplate = canEditRuntime || canEditConsentLocationTemplate(effectiveRoles);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);

  const [flows, setFlows] = useState<PublishedFlowSummary[]>([]);
  const [policies, setPolicies] = useState<InternshipRuntimePoliciesDocument>({});
  const [dailyReportsPolicy, setDailyReportsPolicy] = useState<DailyReportsModulePolicy>(
    DEFAULT_DAILY_REPORTS_POLICY,
  );
  const [courseSurveyPolicy, setCourseSurveyPolicy] = useState<CourseSurveyModulePolicy>(
    DEFAULT_COURSE_SURVEY_POLICY,
  );
  const [workplaceExperiencesPolicy, setWorkplaceExperiencesPolicy] =
    useState<WorkplaceExperiencesModulePolicy>(DEFAULT_WORKPLACE_EXPERIENCES_POLICY);
  const [guides, setGuides] = useState<InternshipGuidesDocument>({ guides: [] });
  const [bale, setBale] = useState<InternshipBaleMessageTemplatesDocument>({ templates: {} });
  const [launch, setLaunch] = useState<InternshipLaunchPhasesDocument | null>(null);
  const [impersonation, setImpersonation] = useState<ImpersonationConfigDto>(defaultImpersonation());
  const [analyticsAccess, setAnalyticsAccess] = useState<HqAnalyticsAccessPolicy | null>(null);

  const flowKeys = useMemo(() => {
    const keys = flows.map((f) => f.key).filter(Boolean);
    return keys.length ? keys : [DEFAULT_FLOW_KEY];
  }, [flows]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [flowList, pol, dailyPol, surveyPol, wePol, g, b, lp, imp, analyticsPol] = await Promise.all([
        fetchInternshipPublishedFlows(),
        fetchInternshipRuntimePolicies(),
        fetchDailyReportsPolicy().catch(() => DEFAULT_DAILY_REPORTS_POLICY),
        fetchCourseSurveyPolicy().catch(() => DEFAULT_COURSE_SURVEY_POLICY),
        fetchWorkplaceExperiencesPolicy().catch(() => DEFAULT_WORKPLACE_EXPERIENCES_POLICY),
        fetchInternshipGuides(),
        fetchInternshipBaleTemplates(),
        fetchInternshipLaunchPhases(),
        getImpersonationConfig().catch(() => defaultImpersonation()),
        fetchHqAnalyticsAccessPolicy().catch(() => null),
      ]);
      setFlows(flowList);
      setPolicies(pol);
      setDailyReportsPolicy(dailyPol);
      setCourseSurveyPolicy(surveyPol);
      setWorkplaceExperiencesPolicy({
        ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY,
        ...wePol,
        availability: {
          ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.availability,
          ...(wePol.availability || {}),
        },
        eligibility: {
          ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.eligibility,
          ...(wePol.eligibility || {}),
        },
        studentWithdraw: {
          ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw,
          ...(wePol.studentWithdraw || {}),
        },
        displayLevels: {
          ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.displayLevels,
          ...(wePol.displayLevels || {}),
        },
        form: {
          ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.form,
          ...(wePol.form || {}),
        },
      });
      setGuides(g);
      setBale(b);
      setLaunch(lp);
      setImpersonation(imp);
      setAnalyticsAccess(analyticsPol);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در بارگذاری تنظیمات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSave = async () => {
    if (!canEditRuntime) {
      setError(MODULE_ACCESS_READ_ONLY_MESSAGE_FA);
      return;
    }
    setSaving(true);
    setError(null);
    setSaveOk(null);
    try {
      const [savedPol, savedDaily, savedSurvey, savedWe, savedG, savedB, savedLp, savedImp, savedAnalytics] =
        await Promise.all([
        putInternshipRuntimePolicies(policies),
        putDailyReportsPolicy(dailyReportsPolicy),
        putCourseSurveyPolicy(courseSurveyPolicy),
        putWorkplaceExperiencesPolicy(workplaceExperiencesPolicy),
        putInternshipGuides(guides),
        putInternshipBaleTemplates(bale),
        launch ? putInternshipLaunchPhases(launch) : Promise.resolve(launch),
        putImpersonationConfig(impersonation),
        analyticsAccess ? putHqAnalyticsAccessPolicy(analyticsAccess) : Promise.resolve(null),
      ]);
      setPolicies(savedPol);
      setDailyReportsPolicy(savedDaily);
      setCourseSurveyPolicy(savedSurvey);
      setWorkplaceExperiencesPolicy(savedWe);
      setGuides(savedG);
      setBale(savedB);
      if (savedLp) setLaunch(savedLp);
      setImpersonation(savedImp);
      if (savedAnalytics) setAnalyticsAccess(savedAnalytics);
      setSaveOk('همهٔ تنظیمات ذخیره شد. فاز لانچ در منو اعمال شد؛ در صورت نیاز یک‌بار رفرش کنید.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ذخیره ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  const updateGuide = (idx: number, patch: Partial<InternshipGuideItem>) => {
    setGuides({
      guides: guides.guides.map((g, i) => (i === idx ? { ...g, ...patch } : g)),
    });
  };

  const launchPhase = launch?.currentLaunchPhase ?? 'timing_permission';
  const phaseRoles = launch?.launchedRoutesByPhase[launchPhase] ?? {};

  return (
    <Box dir="rtl" sx={HQ_EMBEDDED_PAGE_SX}>
      <Stack sx={HQ_EMBEDDED_STACK_SX}>
        <Paper elevation={0} sx={HQ_EMBEDDED_HERO_SX}>
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} alignItems={{ md: 'center' }}>
            <Stack gap={0.5} sx={{ minWidth: 0 }}>
              <Stack direction="row" gap={1} alignItems="center">
                <TuneOutlinedIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={800}>
                  تنظیمات زمان اجرا
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                سیاست‌های فلو، هنرجوی مهمان، هنرآموز مهمان، افزودن دستی نیروی انسانی، ثبت محل کارورزی، نظرسنجی، گزارشات روزانه، راهنماها، پیام بله/شاد، فاز لانچ و ورود نمایشی
              </Typography>
            </Stack>
            <Stack direction="row" gap={1} flexWrap="wrap" sx={{ flexShrink: 0 }}>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-impersonate')}>
                ورود نمایشی
              </Button>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-role-access')}>
                مدیریت دسترسی
              </Button>
              <Button size="small" variant="text" onClick={() => navigateLegacyHash('workflows/hq-reset')}>
                ریست فرایند
              </Button>
              <Button size="small" variant="outlined" startIcon={<RefreshOutlinedIcon />} disabled={loading} onClick={() => void loadAll()}>
                بارگذاری مجدد
              </Button>
              <Button size="small" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={loading || saving || !canEditRuntime} onClick={() => void handleSave()}>
                {saving ? 'در حال ذخیره…' : 'ذخیره'}
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {loading ? <LinearProgress /> : null}
        {!canEditRuntime ? (
          <Alert severity="info">{MODULE_ACCESS_READ_ONLY_MESSAGE_FA}</Alert>
        ) : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        {saveOk ? <Alert severity="success" onClose={() => setSaveOk(null)}>{saveOk}</Alert> : null}

        <Box sx={{ pointerEvents: canEditRuntime ? undefined : 'none', opacity: canEditRuntime ? 1 : 0.85 }}>
        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <AssessmentOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>دسترسی گزارش‌های تحلیلی</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              {analyticsAccess ? (
                <HqAnalyticsAccessPolicySection policy={analyticsAccess} onChange={setAnalyticsAccess} />
              ) : (
                <Alert severity="warning">دسترسی گزارش‌ها بارگذاری نشد.</Alert>
              )}
            </AccordionDetails>
          </Accordion>
        ) : null}
        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <MenuBookOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>دفتر گزارشات روزانه (بدون فلو)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  این بخش فلو منتشرشده ندارد؛ بازهٔ سراسری و نمایش در رصد از سیاست ماژول جداگانه تنظیم می‌شود.
                </Typography>
                <FormControlLabel
                  control={
                    <Switch
                      checked={dailyReportsPolicy.availability.useWindow === true}
                      onChange={(e) =>
                        setDailyReportsPolicy({
                          ...dailyReportsPolicy,
                          availability: {
                            ...dailyReportsPolicy.availability,
                            useWindow: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label="محدود کردن ثبت گزارش به بازهٔ زمانی"
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
                  <TextField
                    label="شروع بازه (ISO)"
                    size="small"
                    fullWidth
                    value={dailyReportsPolicy.availability.startAt || ''}
                    onChange={(e) =>
                      setDailyReportsPolicy({
                        ...dailyReportsPolicy,
                        availability: {
                          ...dailyReportsPolicy.availability,
                          startAt: e.target.value,
                        },
                      })
                    }
                    disabled={!dailyReportsPolicy.availability.useWindow}
                  />
                  <TextField
                    label="پایان بازه (ISO)"
                    size="small"
                    fullWidth
                    value={dailyReportsPolicy.availability.endAt || ''}
                    onChange={(e) =>
                      setDailyReportsPolicy({
                        ...dailyReportsPolicy,
                        availability: {
                          ...dailyReportsPolicy.availability,
                          endAt: e.target.value,
                        },
                      })
                    }
                    disabled={!dailyReportsPolicy.availability.useWindow}
                  />
                </Stack>
                <TextField
                  label="پیام خارج از بازه"
                  size="small"
                  fullWidth
                  value={dailyReportsPolicy.availability.outsideWindowMessageFa || ''}
                  onChange={(e) =>
                    setDailyReportsPolicy({
                      ...dailyReportsPolicy,
                      availability: {
                        ...dailyReportsPolicy.availability,
                        outsideWindowMessageFa: e.target.value,
                      },
                    })
                  }
                />
                <Divider />
                <FormControlLabel
                  control={
                    <Switch
                      checked={dailyReportsPolicy.monitoring.enabled !== false}
                      onChange={(e) =>
                        setDailyReportsPolicy({
                          ...dailyReportsPolicy,
                          monitoring: {
                            ...dailyReportsPolicy.monitoring,
                            enabled: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label="نمایش در فهرست فرایندهای رصد"
                />
                <TextField
                  label="برچسب تب رصد"
                  size="small"
                  fullWidth
                  value={dailyReportsPolicy.monitoring.tabLabel || ''}
                  onChange={(e) =>
                    setDailyReportsPolicy({
                      ...dailyReportsPolicy,
                      monitoring: {
                        ...dailyReportsPolicy.monitoring,
                        tabLabel: e.target.value,
                      },
                    })
                  }
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}
        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <PollOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>نظرسنجی کیفیت دوره (بدون فلو)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  سؤالات فرم از کاتالوگ ثابت سامانه بارگذاری می‌شوند؛ در این بخش فعال‌سازی، بازهٔ ثبت و متن‌های نمایشی فرم تنظیم می‌شود.
                </Typography>
                <FormControlLabel
                  control={
                    <Switch
                      checked={courseSurveyPolicy.enabled !== false}
                      onChange={(e) =>
                        setCourseSurveyPolicy({
                          ...courseSurveyPolicy,
                          enabled: e.target.checked,
                        })
                      }
                    />
                  }
                  label="فعال بودن ثبت نظرسنجی برای هنرجویان"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={courseSurveyPolicy.availability.useWindow === true}
                      onChange={(e) =>
                        setCourseSurveyPolicy({
                          ...courseSurveyPolicy,
                          availability: {
                            ...courseSurveyPolicy.availability,
                            useWindow: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label="محدود کردن ثبت نظرسنجی به بازهٔ زمانی"
                />
                {courseSurveyPolicy.availability.useWindow ? (
                  <Stack spacing={2}>
                    <PolicyJalaliDateTimeField
                      label="شروع بازه"
                      valueIso={courseSurveyPolicy.availability.startAt || ''}
                      onIsoChange={(iso) =>
                        setCourseSurveyPolicy({
                          ...courseSurveyPolicy,
                          availability: {
                            ...courseSurveyPolicy.availability,
                            startAt: iso,
                          },
                        })
                      }
                    />
                    <PolicyJalaliDateTimeField
                      label="پایان بازه"
                      valueIso={courseSurveyPolicy.availability.endAt || ''}
                      onIsoChange={(iso) =>
                        setCourseSurveyPolicy({
                          ...courseSurveyPolicy,
                          availability: {
                            ...courseSurveyPolicy.availability,
                            endAt: iso,
                          },
                        })
                      }
                      error={
                        courseSurveyPolicy.availability.useWindow
                          ? policyWindowRangeErrorFa(
                              courseSurveyPolicy.availability.startAt,
                              courseSurveyPolicy.availability.endAt,
                              'بازهٔ ثبت نظرسنجی',
                            ) ?? undefined
                          : undefined
                      }
                    />
                  </Stack>
                ) : null}
                <TextField
                  label="پیام خارج از بازه / غیرفعال بودن"
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={courseSurveyPolicy.availability.outsideWindowMessageFa || ''}
                  onChange={(e) =>
                    setCourseSurveyPolicy({
                      ...courseSurveyPolicy,
                      availability: {
                        ...courseSurveyPolicy.availability,
                        outsideWindowMessageFa: e.target.value,
                      },
                    })
                  }
                />
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  متن‌های نمایشی فرم
                </Typography>
                <TextField
                  label="عنوان صفحه"
                  size="small"
                  fullWidth
                  value={courseSurveyPolicy.form.titleFa}
                  onChange={(e) =>
                    setCourseSurveyPolicy({
                      ...courseSurveyPolicy,
                      form: { ...courseSurveyPolicy.form, titleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="زیرعنوان / توضیح"
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={courseSurveyPolicy.form.subtitleFa}
                  onChange={(e) =>
                    setCourseSurveyPolicy({
                      ...courseSurveyPolicy,
                      form: { ...courseSurveyPolicy.form, subtitleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="عنوان پیام موفقیت"
                  size="small"
                  fullWidth
                  value={courseSurveyPolicy.form.successTitleFa}
                  onChange={(e) =>
                    setCourseSurveyPolicy({
                      ...courseSurveyPolicy,
                      form: { ...courseSurveyPolicy.form, successTitleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="متن پیام موفقیت"
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={courseSurveyPolicy.form.successBodyFa}
                  onChange={(e) =>
                    setCourseSurveyPolicy({
                      ...courseSurveyPolicy,
                      form: { ...courseSurveyPolicy.form, successBodyFa: e.target.value },
                    })
                  }
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}
        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <RateReviewOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>تجربیات بانک مراکز (بدون فلو)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  ثبت تجربه توسط هنرجو روی صفحهٔ جزئیات مرکز؛ انتشار فقط پس از تأیید سطح‌های فعال در صف بررسی.
                </Typography>
                <FormControlLabel
                  control={
                    <Switch
                      checked={workplaceExperiencesPolicy.enabled !== false}
                      onChange={(e) =>
                        setWorkplaceExperiencesPolicy({
                          ...workplaceExperiencesPolicy,
                          enabled: e.target.checked,
                        })
                      }
                    />
                  }
                  label="فعال بودن ثبت تجربه برای هنرجویان"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={workplaceExperiencesPolicy.availability.useWindow === true}
                      onChange={(e) =>
                        setWorkplaceExperiencesPolicy({
                          ...workplaceExperiencesPolicy,
                          availability: {
                            ...workplaceExperiencesPolicy.availability,
                            useWindow: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label="محدود کردن ثبت تجربه به بازهٔ زمانی"
                />
                {workplaceExperiencesPolicy.availability.useWindow ? (
                  <Stack spacing={2}>
                    <PolicyJalaliDateTimeField
                      label="شروع بازه"
                      valueIso={workplaceExperiencesPolicy.availability.startAt || ''}
                      onIsoChange={(iso) =>
                        setWorkplaceExperiencesPolicy({
                          ...workplaceExperiencesPolicy,
                          availability: {
                            ...workplaceExperiencesPolicy.availability,
                            startAt: iso,
                          },
                        })
                      }
                    />
                    <PolicyJalaliDateTimeField
                      label="پایان بازه"
                      valueIso={workplaceExperiencesPolicy.availability.endAt || ''}
                      onIsoChange={(iso) =>
                        setWorkplaceExperiencesPolicy({
                          ...workplaceExperiencesPolicy,
                          availability: {
                            ...workplaceExperiencesPolicy.availability,
                            endAt: iso,
                          },
                        })
                      }
                      error={
                        workplaceExperiencesPolicy.availability.useWindow
                          ? policyWindowRangeErrorFa(
                              workplaceExperiencesPolicy.availability.startAt,
                              workplaceExperiencesPolicy.availability.endAt,
                              'بازهٔ ثبت تجربه',
                            ) ?? undefined
                          : undefined
                      }
                    />
                  </Stack>
                ) : null}
                <TextField
                  label="پیام خارج از بازه / غیرفعال بودن"
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={workplaceExperiencesPolicy.availability.outsideWindowMessageFa || ''}
                  onChange={(e) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      availability: {
                        ...workplaceExperiencesPolicy.availability,
                        outsideWindowMessageFa: e.target.value,
                      },
                    })
                  }
                />
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  سطوح نمایش تجربیات تأییدشده
                </Typography>
                <FormGroup row>
                  {(
                    [
                      ['student', 'هنرجو'],
                      ['manager', 'مدیر'],
                      ['region', 'منطقه'],
                      ['province', 'استان'],
                      ['hq', 'ستاد'],
                    ] as const
                  ).map(([key, label]) => (
                    <FormControlLabel
                      key={key}
                      control={
                        <Checkbox
                          checked={workplaceExperiencesPolicy.displayLevels[key] !== false}
                          onChange={(e) =>
                            setWorkplaceExperiencesPolicy({
                              ...workplaceExperiencesPolicy,
                              displayLevels: {
                                ...workplaceExperiencesPolicy.displayLevels,
                                [key]: e.target.checked,
                              },
                            })
                          }
                        />
                      }
                      label={label}
                    />
                  ))}
                </FormGroup>
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  شرایط واجدشرایط بودن هنرجو
                </Typography>
                <FormControlLabel
                  control={
                    <Switch
                      checked={
                        workplaceExperiencesPolicy.eligibility.requireApprovedLocation !== false
                      }
                      onChange={(e) =>
                        setWorkplaceExperiencesPolicy({
                          ...workplaceExperiencesPolicy,
                          eligibility: {
                            ...workplaceExperiencesPolicy.eligibility,
                            requireApprovedLocation: e.target.checked,
                          },
                        })
                      }
                    />
                  }
                  label="الزام محل کارورزی تأییدشده"
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="سقف تجربهٔ فعال برای هر هنرجو"
                    type="number"
                    size="small"
                    inputProps={{ min: 1, max: 50 }}
                    value={workplaceExperiencesPolicy.eligibility.maxActivePerStudent}
                    onChange={(e) =>
                      setWorkplaceExperiencesPolicy({
                        ...workplaceExperiencesPolicy,
                        eligibility: {
                          ...workplaceExperiencesPolicy.eligibility,
                          maxActivePerStudent: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                  />
                  <TextField
                    label="سقف تجربهٔ فعال برای هر مرکز و هنرجو"
                    type="number"
                    size="small"
                    inputProps={{ min: 1, max: 10 }}
                    value={workplaceExperiencesPolicy.eligibility.maxActivePerWorkplacePerStudent}
                    onChange={(e) =>
                      setWorkplaceExperiencesPolicy({
                        ...workplaceExperiencesPolicy,
                        eligibility: {
                          ...workplaceExperiencesPolicy.eligibility,
                          maxActivePerWorkplacePerStudent: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                  />
                </Stack>
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  حذف تجربه توسط هنرجو
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  حذف نرم است و تجربهٔ حذف‌شده برای هنرجو، مدیر و کارشناسان دیده نمی‌شود.
                  متن تجربه در فهرست نمایش داده نمی‌شود؛ مشاهده فقط وقتی ثبت می‌شود که مدیر یا کارشناس همان تجربه را باز کند.
                  تجربهٔ داخل هنرستان (ثبت‌شده برای دوره) تا قبل از باز شدن توسط مدیر یا کارشناس قابل حذف است.
                </Typography>
                {(() => {
                  const withdraw = {
                    ...DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw,
                    ...(workplaceExperiencesPolicy.studentWithdraw || {}),
                  };
                  const setWithdraw = (
                    patch: Partial<typeof DEFAULT_WORKPLACE_EXPERIENCES_POLICY.studentWithdraw>,
                  ) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      studentWithdraw: { ...withdraw, ...patch },
                    });
                  return (
                    <Stack spacing={2}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={withdraw.enabled !== false}
                            onChange={(e) => setWithdraw({ enabled: e.target.checked })}
                          />
                        }
                        label="مجاز بودن حذف تجربه توسط هنرجو"
                      />
                      <FormControl size="small" fullWidth disabled={withdraw.enabled === false}>
                        <InputLabel>تا کی می‌تواند حذف کند</InputLabel>
                        <Select
                          label="تا کی می‌تواند حذف کند"
                          value={withdraw.until || 'before_manager_seen'}
                          onChange={(e) =>
                            setWithdraw({
                              until:
                                e.target.value === 'before_review_decision'
                                  ? 'before_review_decision'
                                  : 'before_manager_seen',
                            })
                          }
                        >
                          <MenuItem value="before_manager_seen">
                            تا قبل از باز کردن همان تجربه توسط مدیر یا کارشناس
                          </MenuItem>
                          <MenuItem value="before_review_decision">
                            تا قبل از تأیید یا رد مدیر
                          </MenuItem>
                        </Select>
                      </FormControl>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={withdraw.useWindow === true}
                            disabled={withdraw.enabled === false}
                            onChange={(e) => setWithdraw({ useWindow: e.target.checked })}
                          />
                        }
                        label="محدود کردن حذف به بازهٔ زمانی"
                      />
                      {withdraw.useWindow ? (
                        <Stack spacing={2}>
                          <PolicyJalaliDateTimeField
                            label="شروع بازهٔ حذف"
                            valueIso={withdraw.startAt || ''}
                            onIsoChange={(iso) => setWithdraw({ startAt: iso })}
                          />
                          <PolicyJalaliDateTimeField
                            label="پایان بازهٔ حذف"
                            valueIso={withdraw.endAt || ''}
                            onIsoChange={(iso) => setWithdraw({ endAt: iso })}
                            error={
                              withdraw.useWindow
                                ? policyWindowRangeErrorFa(
                                    withdraw.startAt,
                                    withdraw.endAt,
                                    'بازهٔ حذف تجربه',
                                  ) ?? undefined
                                : undefined
                            }
                          />
                        </Stack>
                      ) : null}
                      <TextField
                        label="پیام وقتی حذف غیرفعال است"
                        size="small"
                        fullWidth
                        multiline
                        minRows={2}
                        value={withdraw.disabledMessageFa || ''}
                        onChange={(e) => setWithdraw({ disabledMessageFa: e.target.value })}
                      />
                      <TextField
                        label="پیام بعد از باز شدن تجربه توسط مدیر یا کارشناس"
                        size="small"
                        fullWidth
                        multiline
                        minRows={2}
                        value={withdraw.afterCutoffMessageFa || ''}
                        onChange={(e) => setWithdraw({ afterCutoffMessageFa: e.target.value })}
                      />
                      <TextField
                        label="پیام خارج از بازهٔ حذف"
                        size="small"
                        fullWidth
                        multiline
                        minRows={2}
                        value={withdraw.outsideWindowMessageFa || ''}
                        onChange={(e) => setWithdraw({ outsideWindowMessageFa: e.target.value })}
                      />
                    </Stack>
                  );
                })()}
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  سطوح بررسی (تأیید / رد)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  برای هر سطح فعال، تصمیم‌های مجاز را مشخص کنید. تأیید و رد بدون یادداشت به هنرجو انجام می‌شود.
                </Typography>
                {INTERNSHIP_REVIEW_STAGE_KEYS.map((stageKey) => {
                  const gate: InternshipReviewStageGate = {
                    enabled: true,
                    useWindow: false,
                    startAt: '',
                    endAt: '',
                    outsideWindowMessageFa: '',
                    allowedDecisions: ['APPROVE', 'REJECT'],
                    ...(workplaceExperiencesPolicy.reviewStages[stageKey] || {}),
                  };
                  const experienceDecisions = REVIEW_STAGE_DECISIONS.filter(
                    (d) => d.id === 'APPROVE' || d.id === 'REJECT',
                  );
                  const allIds = experienceDecisions.map((d) => d.id);
                  const unrestricted = !gate.allowedDecisions?.length;
                  return (
                    <Paper key={stageKey} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                        {INTERNSHIP_REVIEW_STAGE_LABELS[stageKey]}
                      </Typography>
                      <Stack spacing={1}>
                        <FormControlLabel
                          control={
                            <Switch
                              checked={gate.enabled !== false}
                              onChange={(e) =>
                                setWorkplaceExperiencesPolicy({
                                  ...workplaceExperiencesPolicy,
                                  reviewStages: {
                                    ...workplaceExperiencesPolicy.reviewStages,
                                    [stageKey]: { ...gate, enabled: e.target.checked },
                                  },
                                })
                              }
                            />
                          }
                          label="مجاز بودن بررسی در این سطح"
                        />
                        <FormGroup row>
                          {experienceDecisions.map((d) => (
                            <FormControlLabel
                              key={d.id}
                              control={
                                <Checkbox
                                  size="small"
                                  checked={
                                    unrestricted || (gate.allowedDecisions ?? []).includes(d.id)
                                  }
                                  disabled={gate.enabled === false}
                                  onChange={(e) => {
                                    const cur = unrestricted
                                      ? [...allIds]
                                      : [...(gate.allowedDecisions ?? [])];
                                    const set = new Set(cur);
                                    if (e.target.checked) set.add(d.id);
                                    else set.delete(d.id);
                                    const allowed = [...set];
                                    setWorkplaceExperiencesPolicy({
                                      ...workplaceExperiencesPolicy,
                                      reviewStages: {
                                        ...workplaceExperiencesPolicy.reviewStages,
                                        [stageKey]: {
                                          ...gate,
                                          allowedDecisions:
                                            allowed.length >= allIds.length ? undefined : allowed,
                                        },
                                      },
                                    });
                                  }}
                                />
                              }
                              label={d.label}
                            />
                          ))}
                        </FormGroup>
                      </Stack>
                    </Paper>
                  );
                })}
                <Divider />
                <Typography variant="subtitle2" fontWeight={800} color="primary.dark">
                  متن‌های نمایشی فرم
                </Typography>
                <TextField
                  label="عنوان فرم"
                  size="small"
                  fullWidth
                  value={workplaceExperiencesPolicy.form.titleFa}
                  onChange={(e) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      form: { ...workplaceExperiencesPolicy.form, titleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="زیرعنوان"
                  size="small"
                  fullWidth
                  value={workplaceExperiencesPolicy.form.subtitleFa}
                  onChange={(e) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      form: { ...workplaceExperiencesPolicy.form, subtitleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="عنوان پیام موفقیت"
                  size="small"
                  fullWidth
                  value={workplaceExperiencesPolicy.form.successTitleFa}
                  onChange={(e) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      form: { ...workplaceExperiencesPolicy.form, successTitleFa: e.target.value },
                    })
                  }
                />
                <TextField
                  label="متن پیام موفقیت"
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={workplaceExperiencesPolicy.form.successBodyFa}
                  onChange={(e) =>
                    setWorkplaceExperiencesPolicy({
                      ...workplaceExperiencesPolicy,
                      form: { ...workplaceExperiencesPolicy.form, successBodyFa: e.target.value },
                    })
                  }
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}
        {!loading && launch ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center" flex={1} minWidth={0}>
                <RocketLaunchOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>فازبندی راه‌اندازی تدریجی (منو و دسترسی‌ها)</Typography>
                <InternshipLaunchPhasingHelpButton />
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <FormControl size="small" sx={{ minWidth: 280 }}>
                  <InputLabel>مرحلهٔ فعلی راه‌اندازی</InputLabel>
                  <Select
                    label="مرحلهٔ فعلی راه‌اندازی"
                    value={launch.currentLaunchPhase}
                    onChange={(e) => setLaunch({ ...launch, currentLaunchPhase: String(e.target.value) })}
                  >
                    {Object.entries(launch.phaseLabels).map(([id, label]) => (
                      <MenuItem key={id} value={id}>
                        {label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 220 }}>
                  <InputLabel>نمایش بخش‌های هنوز فعال‌نشده</InputLabel>
                  <Select
                    label="نمایش بخش‌های هنوز فعال‌نشده"
                    value={launch.unlaunchedNavVisibility}
                    onChange={(e) =>
                      setLaunch({
                        ...launch,
                        unlaunchedNavVisibility: e.target.value as 'dimmed' | 'hidden',
                      })
                    }
                  >
                    <MenuItem value="dimmed">کم‌رنگ در منو (پیش‌فرض)</MenuItem>
                    <MenuItem value="hidden">مخفی از منو</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  label="متن راهنمای «به‌زودی» برای بخش‌های غیرفعال"
                  size="small"
                  fullWidth
                  value={launch.launchDisabledHint}
                  onChange={(e) => setLaunch({ ...launch, launchDisabledHint: e.target.value })}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={launch.introductionLetterEnabled === true}
                      onChange={(e) =>
                        setLaunch({ ...launch, introductionLetterEnabled: e.target.checked })
                      }
                    />
                  }
                  label="فعال‌سازی صدور و چاپ معرفینامه محل کارورزی خارج از هنرستان"
                />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: -1 }}>
                  پیش‌فرض غیرفعال است تا اتصال کامل به مجوز دوره (ساعات و تاریخ‌ها) آماده شود.
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  برای توضیح همهٔ بخش‌ها، آیکن ? کنار عنوان را بزنید.
                </Typography>
                {Object.keys(ROLE_LABELS).map((role) => {
                  const routes = phaseRoles[role] ?? ['dashboard'];
                  const all = KNOWN_ROUTES[role] ?? [];
                  const isFull = routes.includes('*');
                  return (
                    <Paper key={role} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                        {ROLE_LABELS[role]}
                      </Typography>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={isFull}
                            onChange={(e) => {
                              const next = { ...launch.launchedRoutesByPhase };
                              const phase = { ...(next[launchPhase] ?? {}) };
                              phase[role] = e.target.checked ? ['*'] : ['dashboard'];
                              next[launchPhase] = phase;
                              setLaunch({ ...launch, launchedRoutesByPhase: next });
                            }}
                          />
                        }
                        label="فعال‌سازی همهٔ بخش‌های منو"
                      />
                      {!isFull ? (
                        <FormGroup sx={{ pl: 1 }}>
                          {sortInternshipLaunchRoutes(all).map((route) => {
                            const isChild = internshipRouteIsImplicitChild(route);
                            return (
                              <FormControlLabel
                                key={route}
                                sx={{ alignItems: 'flex-start', ml: isChild ? 2 : 0 }}
                                control={
                                  <Checkbox
                                    size="small"
                                    sx={{ pt: 0.25 }}
                                    checked={routes.includes(route)}
                                    onChange={(e) => {
                                      const next = { ...launch.launchedRoutesByPhase };
                                      const phase = { ...(next[launchPhase] ?? {}) };
                                      const cur = new Set(phase[role] ?? []);
                                      if (e.target.checked) cur.add(route);
                                      else cur.delete(route);
                                      phase[role] = [...cur];
                                      next[launchPhase] = phase;
                                      setLaunch({ ...launch, launchedRoutesByPhase: next });
                                    }}
                                  />
                                }
                                label={
                                  <Typography variant="body2" sx={{ lineHeight: 1.5, pt: 0.25 }}>
                                    {internshipRouteLabelFa(route)}
                                    {isChild ? (
                                      <Typography
                                        component="span"
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ mr: 0.5 }}
                                      >
                                        {' '}
                                        (زیرصفحه)
                                      </Typography>
                                    ) : null}
                                  </Typography>
                                }
                              />
                            );
                          })}
                        </FormGroup>
                      ) : null}
                    </Paper>
                  );
                })}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <MenuBookOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>راهنماهای نمایشی در صفحات</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() =>
                    setGuides({
                      guides: [
                        ...guides.guides,
                        {
                          id: `guide_${Date.now()}`,
                          title: 'راهنمای جدید',
                          body: '',
                          severity: 'info',
                          enabled: true,
                          placement: { surface: 'legacy_page', trigger: 'page_top', route: 'dashboard', flowKey: DEFAULT_FLOW_KEY },
                        },
                      ],
                    })
                  }
                >
                  افزودن راهنما
                </Button>
                {guides.guides.map((g, idx) => (
                  <Paper key={g.id} variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1}>
                      <FormControlLabel
                        control={<Switch checked={g.enabled} onChange={(e) => updateGuide(idx, { enabled: e.target.checked })} />}
                        label="نمایش برای کاربران"
                      />
                      <TextField label="شناسه راهنما" size="small" value={g.id} onChange={(e) => updateGuide(idx, { id: e.target.value })} />
                      <TextField label="عنوان راهنما" size="small" value={g.title} onChange={(e) => updateGuide(idx, { title: e.target.value })} />
                      <TextField label="متن راهنما" size="small" multiline minRows={3} value={g.body} onChange={(e) => updateGuide(idx, { body: e.target.value })} />
                      <Stack direction="row" gap={1} flexWrap="wrap">
                        <FormControl size="small" sx={{ minWidth: 180 }}>
                          <InputLabel>نقش مخاطب</InputLabel>
                          <Select
                            label="نقش مخاطب"
                            value={g.placement.role ?? ''}
                            onChange={(e) => updateGuide(idx, { placement: { ...g.placement, role: String(e.target.value) } })}
                          >
                            <MenuItem value="">همه نقش‌ها</MenuItem>
                            {Object.entries(ROLE_LABELS).map(([rk, rl]) => (
                              <MenuItem key={rk} value={rk}>
                                {rl}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        <FormControl size="small" sx={{ minWidth: 220 }}>
                          <InputLabel>صفحه نمایش</InputLabel>
                          <Select
                            label="صفحه نمایش"
                            value={g.placement.route ?? 'dashboard'}
                            onChange={(e) => updateGuide(idx, { placement: { ...g.placement, route: String(e.target.value) } })}
                          >
                            {Object.keys(INTERNSHIP_ROUTE_LABELS_FA).map((route) => (
                              <MenuItem key={route} value={route}>
                                {internshipRouteLabelFa(route)}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </Stack>
                      <Button size="small" color="error" onClick={() => setGuides({ guides: guides.guides.filter((_, i) => i !== idx) })}>
                        حذف راهنما
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading && bale.labels ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <SmsOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>متن پیام‌های بله و شاد</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                {bale.shaadNoteFa ? (
                  <Alert severity="info" variant="outlined">
                    پیام‌های شاد از همین قالب‌ها استفاده می‌کنند.
                  </Alert>
                ) : null}
                {Object.keys(bale.labels).map((key) => (
                  <TextField
                    key={key}
                    label={bale.labels![key]}
                    value={bale.templates[key] ?? ''}
                    onChange={(e) => setBale({ ...bale, templates: { ...bale.templates, [key]: e.target.value } })}
                    fullWidth
                    multiline
                    minRows={3}
                    helperText="می‌توانید از متغیرهای {{schoolName}}، {{caseTitle}}، {{trackingCode}} و {{courseLabel}} استفاده کنید."
                  />
                ))}
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <VisibilityOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>ورود نمایشی برای تست (پایلوت)</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                  با فعال‌کردن این قابلیت، مدیر اپ می‌تواند برای تست، به‌جای کاربر دیگر وارد سامانه شود.
                </Typography>
                <Stack direction="row" gap={2} flexWrap="wrap" alignItems="center">
                  <FormControlLabel
                    control={
                      <Switch
                        checked={impersonation.enabled}
                        onChange={(e) => setImpersonation({ ...impersonation, enabled: e.target.checked })}
                      />
                    }
                    label="فعال بودن ورود نمایشی"
                  />
                  <TextField
                    label="مدت اعتبار نشست (دقیقه)"
                    type="number"
                    size="small"
                    value={impersonation.ttlMinutes}
                    onChange={(e) => setImpersonation({ ...impersonation, ttlMinutes: Number(e.target.value) || 60 })}
                    sx={{ width: 200 }}
                  />
                </Stack>
                <TextField
                  label="نقش‌های مجاز برای شروع ورود نمایشی (هر خط یک مورد)"
                  size="small"
                  multiline
                  minRows={3}
                  fullWidth
                  value={(impersonation.allowedActorRoleBranches || []).join('\n')}
                  onChange={(e) =>
                    setImpersonation({
                      ...impersonation,
                      allowedActorRoleBranches: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  helperText="معمولاً مدیر اپ و نقش‌های ستادی. این مقادیر فنی هستند و توسط پشتیبانی تنظیم می‌شوند."
                  inputProps={{ dir: 'ltr', style: { fontFamily: 'monospace', fontSize: '0.82rem' } }}
                />
              </Stack>
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <DescriptionOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>ثبت محل کارورزی — فرم خام رضایت‌نامه</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <HqConsentLocationTemplateSection canEdit={canEditConsentTemplate} embedded={false} />
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <PersonPinCircleOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>هنرجوی مهمان</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
              <GuestStudentPolicyEditor
                value={
                  policies[LOCATION_REGISTRATION_FLOW_KEY]?.businessParams?.guestStudentAdd ??
                  DEFAULT_GUEST_STUDENT_ADD_UI
                }
                onChange={(next) => {
                  const pol = policies[LOCATION_REGISTRATION_FLOW_KEY] ?? defaultPolicy();
                  setPolicies({
                    ...policies,
                    [LOCATION_REGISTRATION_FLOW_KEY]: {
                      ...pol,
                      businessParams: {
                        ...pol.businessParams,
                        guestStudentAdd: next,
                      },
                    },
                  });
                }}
              />
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <PersonAddAltOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>هنرآموز مهمان</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <GuestTeacherPolicyEditor
                value={
                  (policies['internship.classification.v1'] ?? defaultPolicy()).businessParams
                    ?.guestTeacherAdd
                }
                onChange={(guestTeacherAdd) => {
                  const flowKey = 'internship.classification.v1';
                  const current = policies[flowKey] ?? defaultPolicy();
                  setPolicies({
                    ...policies,
                    [flowKey]: {
                      ...current,
                      businessParams: {
                        ...current.businessParams,
                        guestTeacherAdd,
                      },
                    },
                  });
                }}
              />
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading ? (
          <Accordion disableGutters sx={HQ_ACCORDION_SX}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction="row" gap={1} alignItems="center">
                <BadgeOutlinedIcon fontSize="small" color="primary" />
                <Typography fontWeight={900}>افزودن دستی نیروی انسانی</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 2 }}>
              <ManagerCadreGrantPolicyEditor
                value={
                  (policies['internship.classification.v1'] ?? defaultPolicy()).businessParams
                    ?.managerCadreGrant
                }
                onChange={(managerCadreGrant) => {
                  const flowKey = 'internship.classification.v1';
                  const current = policies[flowKey] ?? defaultPolicy();
                  setPolicies({
                    ...policies,
                    [flowKey]: {
                      ...current,
                      businessParams: {
                        ...current.businessParams,
                        managerCadreGrant,
                      },
                    },
                  });
                }}
              />
            </AccordionDetails>
          </Accordion>
        ) : null}

        {!loading
          ? flowKeys.map((fk) => {
              const meta = flows.find((f) => f.key === fk);
              const pol = policies[fk] ?? defaultPolicy();
              const flowTitle = meta?.name
                ? `${meta.name} — سیاست‌های گردش‌کار`
                : 'سیاست‌های گردش‌کار';
              return (
                <Accordion
                  key={fk}
                  disableGutters
                  sx={HQ_ACCORDION_SX}
                >
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography fontWeight={900}>{flowTitle}</Typography>
                  </AccordionSummary>
                  <AccordionDetails sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
                    <FlowPolicyEditor
                      flowKey={fk}
                      policy={pol}
                      onChange={(next) => setPolicies({ ...policies, [fk]: next })}
                    />
                  </AccordionDetails>
                </Accordion>
              );
            })
          : null}
        </Box>
      </Stack>
    </Box>
  );
}
