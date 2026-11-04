import type { ReactNode } from 'react';
import {
  Box,
  Chip,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { type Theme } from '@mui/material/styles';
import ClassOutlinedIcon from '@mui/icons-material/ClassOutlined';
import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts';
import type { SvgIconComponent } from '@mui/icons-material';
import type { HqInternshipAnalyticsBucket } from '../../api/hqAnalytics';
import {
  fetchHqClassificationRichReport,
  fetchHqGradeCertificateRichReport,
  fetchHqStaffAssignmentRichReport,
  type HqProcessDistributionRow,
  type HqProcessRichAnalyticsBase,
} from '../../api/hqProcessAnalytics';
import { toPersianDigits } from '../../utils/persianDigits';
import {
  internshipGradeCertificateStatusFa,
  internshipStaffAssignmentStatusFa,
} from '../../utils/internshipResetLabels';
import type { HqIranMapReportKind } from './HqInternshipIranProvinceMapPanel';
import { hqWorkflowRtlDataTableSx } from './hqWorkflowUiStyles';
import {
  classStaffStatusFa,
  classificationWorkflowAggregateSegments,
  gradeWorkflowAggregateSegments,
  processDistributionLabelFn,
  safeClassificationStatusFa,
  safeGradeStatusFa,
  safeStaffStatusFa,
  staffWorkflowAggregateSegments,
  type ProcessDistributionDimension,
} from './hqProcessAnalyticsLabels';

export type HqProcessKey = 'classification' | 'staff-assignment' | 'grade-certificate';

export type HqProcessRichReportData = HqProcessRichAnalyticsBase & Record<string, unknown>;

export type HqProcessStatTileDef = {
  title: string;
  value: number;
  subtitle?: string;
  accent: string;
};

export type HqProcessReportSection = {
  id: string;
  titleFa: string;
};

export type HqProcessSampleColumn<T = Record<string, unknown>> = {
  id: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  render: (row: T) => ReactNode;
};

export type HqProcessTerritoryMetricLabels = {
  total: string;
  primary: string;
  secondary: string;
  tertiary: string;
  quaternary: string;
};

export type HqProcessDistributionGroup = {
  overline: string;
  dimensions: string[];
  subtitle?: string;
};

export type HqProcessAnalyticsReportConfig = {
  processKey: HqProcessKey;
  title: string;
  subtitle: string;
  cohortLabelFa: string;
  guideNotesFa?: string[];
  Icon: SvgIconComponent;
  mapReportKind: HqIranMapReportKind;
  fetchReport: (params: {
    from?: string | null;
    to?: string | null;
    bucket?: HqInternshipAnalyticsBucket | null;
    provincePath?: string | null;
    regionPath?: string | null;
    schoolCode?: string | null;
    academicYear?: string | null;
    locationScope?: string | null;
    periodType?: string | null;
    majorId?: string | null;
    grade?: string | null;
    studentGender?: string | null;
    workflowStatus?: string | null;
  }) => Promise<HqProcessRichReportData>;
  statTiles: (data: HqProcessRichReportData, theme: Theme) => HqProcessStatTileDef[];
  /** اگر خالی/undefined باشد بخش نمونه رندر نمی‌شود */
  sampleColumns?: HqProcessSampleColumn[];
  sections: HqProcessReportSection[];
  territoryLabels: HqProcessTerritoryMetricLabels;
  territoryTableCaption?: string;
  filters: {
    locationScope?: boolean;
    periodType?: boolean;
    majorId?: boolean;
    /** پایه تحصیلی کلاس: ۱۰ / ۱۱ / ۱۲ */
    grade?: boolean;
    /** نوع مدرسه (پسرانه/دخترانه/مختلط) — مثل مجوز */
    studentGender?: boolean;
    workflowStatus?: boolean;
    workflowStatusOptions?: Array<{ value: string; label: string }>;
  };
  statusLabel: (key: string) => string;
  distributionTitles: Record<string, { title: string; subtitle?: string; valueUnit?: string }>;
  distributionGroups: HqProcessDistributionGroup[];
  workflowDistributionTitle?: string;
  workflowDistributionSubtitle?: string;
  workflowAggregateSegments?: (statusFunnel: Record<string, number>) => Array<{ name: string; value: number }>;
  timeSeriesLabel: string;
  /** اگر خالی باشد بخش نمونه/آخرین ردیف‌ها رندر نمی‌شود */
  samplesTitle?: string;
  samplesSectionId?: string;
  processExtraSection: ((props: { data: HqProcessRichReportData; theme: Theme }) => ReactNode) | null;
};

function pct(part: number, total: number): string {
  if (total <= 0) return '۰';
  return ((100 * part) / total).toLocaleString('fa-IR', { maximumFractionDigits: 1 });
}

const ADMIN_POSITION_LABELS_FA: Record<string, string> = {
  MANAGER: 'مدیر',
  DEPUTY_TECHNICAL: 'معاون فنی',
  DEPUTY_EDUCATIONAL: 'معاون آموزشی',
  DEPUTY_EXECUTIVE: 'معاون اجرایی',
  DEPUTY: 'معاون',
  DEPARTMENT_HEAD: 'سرپرست',
  JANITOR: 'خدمتگزار',
  WAREHOUSE_KEEPER_VOCATIONAL: 'انباردار بخش هنرستان',
  CARETAKER_JANITOR: 'سرایداروخدمتگزار',
  MANAGER_LITERACY_CENTER: 'مدیر پایگاه سوادآموزی',
  MANAGER_SPECIAL_SCHOOL: 'مدیر مدرسه استثنائی',
  MANAGER_TECHNICAL_SCHOOL: 'مدیر هنرستان فنی',
  MANAGER_KARDANESH_SCHOOL: 'مدیر هنرستان کارودانش',
  COUNSELOR: 'مشاور',
  DEPUTY_EDUCATIONAL_RESEARCH: 'معاون آموزشی و پژوهشی',
  DEPUTY_GENERAL_AFFAIRS: 'معاون امورعمومی مدارس',
  DEPUTY_CULTURAL_PE: 'معاون پرورشی و تربیت بدنی مدرسه',
  ADMINISTRATIVE: 'سایر پست‌های اداری',
};

function adminPositionLabelFa(position: string): string {
  const value = String(position || '').trim();
  if (!value) return 'سایر پست‌های اداری';
  if (/[\u0600-\u06FF]/.test(value)) return value;
  return ADMIN_POSITION_LABELS_FA[value.toUpperCase()] || 'سایر پست‌های اداری';
}

const SHARED_DISTRIBUTION_TITLES: HqProcessAnalyticsReportConfig['distributionTitles'] = {
  status: { title: 'وضعیت', valueUnit: 'مورد' },
  locationScope: { title: 'محل اجرا', valueUnit: 'مورد', subtitle: 'داخل یا خارج هنرستان' },
  periodType: { title: 'نوع دوره', valueUnit: 'مورد' },
  academicYear: { title: 'سال تحصیلی', valueUnit: 'مورد' },
  major: { title: 'رشته', subtitle: 'بر اساس واژه‌نامه سیدا', valueUnit: 'کلاس' },
  grade: { title: 'پایه تحصیلی', valueUnit: 'مورد' },
  schoolType: {
    title: 'نوع مدرسه (جنسیت)',
    valueUnit: 'کلاس',
    subtitle: 'بر اساس نوع مدرسه در اطلاعات سازمانی — پسرانه / دخترانه / مختلط؛ نه جنسیت تک‌تک هنرجو',
  },
};

const CLASSIFICATION_ATTRIBUTE_GROUP: HqProcessDistributionGroup = {
  overline: 'ویژگی‌های کلاس',
  dimensions: ['locationScope', 'periodType', 'academicYear', 'grade', 'major', 'schoolType'],
  subtitle: 'توزیع کلاس‌ها بر اساس ویژگی‌های ثبت‌شده',
};

const GRADE_ATTRIBUTE_GROUP: HqProcessDistributionGroup = {
  overline: 'ویژگی‌های کلاس',
  dimensions: ['locationScope', 'periodType', 'academicYear', 'grade', 'major', 'schoolType'],
  subtitle: 'توزیع پروفایل‌های ثبت نمره؛ نوع مدرسه از اطلاعات سازمانی مدرسه است',
};

const WORKFLOW_GROUP: HqProcessDistributionGroup = {
  overline: 'وضعیت در گردش‌کار',
  dimensions: ['status'],
};

const STAFF_WORKFLOW_OPTIONS = [
  { value: 'not_started', label: internshipStaffAssignmentStatusFa('not_started') },
  { value: 'eligible', label: internshipStaffAssignmentStatusFa('eligible') },
  { value: 'admin_draft', label: internshipStaffAssignmentStatusFa('admin_draft') },
  { value: 'submitted_to_region', label: internshipStaffAssignmentStatusFa('submitted_to_region') },
  { value: 'region_approved', label: internshipStaffAssignmentStatusFa('region_approved') },
  { value: 'region_rejected', label: internshipStaffAssignmentStatusFa('region_rejected') },
  { value: 'region_returned', label: internshipStaffAssignmentStatusFa('region_returned') },
  { value: 'submitted_to_hrm', label: internshipStaffAssignmentStatusFa('submitted_to_hrm') },
  { value: 'hrm_approved_locked', label: internshipStaffAssignmentStatusFa('hrm_approved_locked') },
  { value: 'hrm_rejected', label: internshipStaffAssignmentStatusFa('hrm_rejected') },
];

const GRADE_WORKFLOW_OPTIONS = [
  { value: 'not_started', label: internshipGradeCertificateStatusFa('not_started') },
  { value: 'supervisor_draft', label: internshipGradeCertificateStatusFa('supervisor_draft') },
  { value: 'workshop_draft', label: internshipGradeCertificateStatusFa('workshop_draft') },
  { value: 'in_progress', label: internshipGradeCertificateStatusFa('in_progress') },
  { value: 'pending_manager_review', label: internshipGradeCertificateStatusFa('pending_manager_review') },
  { value: 'supervisor_submitted', label: internshipGradeCertificateStatusFa('supervisor_submitted') },
  { value: 'workshop_submitted', label: internshipGradeCertificateStatusFa('workshop_submitted') },
  { value: 'both_submitted', label: internshipGradeCertificateStatusFa('both_submitted') },
  { value: 'returned_to_supervisor', label: internshipGradeCertificateStatusFa('returned_to_supervisor') },
  { value: 'supervisor_returned', label: internshipGradeCertificateStatusFa('supervisor_returned') },
  { value: 'workshop_returned', label: internshipGradeCertificateStatusFa('workshop_returned') },
  { value: 'manager_in_progress', label: internshipGradeCertificateStatusFa('manager_in_progress') },
  { value: 'manager_approved', label: internshipGradeCertificateStatusFa('manager_approved') },
];

function ClassificationExtraSection({ data, theme }: { data: HqProcessRichReportData; theme: Theme }) {
  const overview = data.overview as
    | {
        total?: number;
        classesWithMentor?: number;
        classesWithoutMentor?: number;
        artTeachers?: number;
        masterCraftsmen?: number;
        gradeEntryCompleted?: number;
        gradeEntryRemaining?: number;
      }
    | undefined;
  const f07 = data.f07Readiness as
    | {
        ready?: number;
        incomplete?: number;
        supervisorAssigned?: number;
        complete?: number;
        byClassStaffStatus?: Record<string, number>;
      }
    | undefined;

  const total = overview?.total ?? 0;
  const f07Bar = f07?.byClassStaffStatus && Object.keys(f07.byClassStaffStatus).length
    ? Object.entries(f07.byClassStaffStatus)
        .map(([key, count]) => ({ name: classStaffStatusFa(key), count }))
        .sort((a, b) => b.count - a.count)
    : f07
      ? [
          { name: 'آماده', count: f07.ready ?? 0 },
          { name: 'ناقص', count: f07.incomplete ?? 0 },
        ]
      : [];

  return (
    <>
      {overview ? (
        <Paper
          id="hq-process-section-mentorCoverage"
          variant="outlined"
          sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}
        >
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            پوشش مربی و ورود نمره
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            شمارش از داده‌های محلی کلاس و پروفایل نمره؛ بدون فراخوانی Base Entity در زمان محاسبه.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Chip color="info" label={`هنرآموز: ${(overview.artTeachers ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="secondary" label={`استادکار: ${(overview.masterCraftsmen ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="success" label={`با مربی: ${(overview.classesWithMentor ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="error" label={`بدون مربی: ${(overview.classesWithoutMentor ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip
              color="primary"
              label={`ورود نمره تکمیل: ${(overview.gradeEntryCompleted ?? 0).toLocaleString('fa-IR')} (${pct(overview.gradeEntryCompleted ?? 0, total)}٪)`}
              sx={{ fontWeight: 800 }}
            />
            <Chip
              color="warning"
              label={`ورود نمره مانده: ${(overview.gradeEntryRemaining ?? 0).toLocaleString('fa-IR')} (${pct(overview.gradeEntryRemaining ?? 0, total)}٪)`}
              sx={{ fontWeight: 800 }}
            />
          </Stack>
        </Paper>
      ) : null}

      {f07 ? (
        <Paper
          id="hq-process-section-mentorReadiness"
          variant="outlined"
          sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}
        >
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            آمادگی مربی در کلاس
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            کلاس‌هایی که مربی یا سرپرست کلاس ثبت‌شده دارند، برای مرحلهٔ تخصیص نیروی اداری آماده‌ترند.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
            <Chip color="success" label={`آماده: ${(f07.ready ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="warning" label={`ناقص: ${(f07.incomplete ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="info" label={`مربی تخصیص‌یافته: ${(f07.supervisorAssigned ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="primary" label={`کامل: ${(f07.complete ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
          </Stack>
          {f07Bar.length > 0 ? (
            <Box dir="ltr" sx={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={f07Bar}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                  <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                  <Bar dataKey="count" name="کلاس" fill={theme.palette.info.main} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          ) : null}
        </Paper>
      ) : null}
    </>
  );
}

function StaffExtraSection({ data, theme }: { data: HqProcessRichReportData; theme: Theme }) {
  const personnel = data.personnelComposition as
    | {
        totalEducationalPersonnel?: number;
        artTeachers?: number;
        masterCraftsmen?: number;
        totalAdministrativePersonnel?: number;
        managers?: { personnelCount?: number; allocatedHours?: number };
        deputies?: { personnelCount?: number; allocatedHours?: number };
        otherAdministrative?: { personnelCount?: number; allocatedHours?: number };
        administrativePositions?: Array<{
          position: string;
          personnelCount: number;
          allocatedHours: number;
        }>;
      }
    | undefined;
  const regionKartabl = data.regionKartabl as
    | { pending?: number; returned?: number; returnRate?: number; approved?: number }
    | undefined;
  const hourCap = data.hourCapUtilization as
    | {
        avgAllocatedRatio?: number;
        avgAllocatedHours?: number;
        avgTotalCapHours?: number;
        nearCap?: number;
        nearCapRatioThreshold?: number;
        schoolsWithReadyClassesButNoAllocation?: number;
      }
    | undefined;
  const blockers = data.supervisorBlockers as
    | {
        schoolCount?: number;
        samples?: Array<{ schoolOrgPath: string; school: string; province: string; region: string; blockedClasses: number }>;
      }
    | undefined;

  return (
    <>
      {personnel ? (
        <Paper id="hq-process-section-personnelComposition" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            ترکیب نیرو — مدارس دارای پروفایل تخصیص
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            هنرآموز و استادکار فقط از کلاس‌های مدارسی شمرده می‌شوند که پروفایل تخصیص اداری در این گزارش دارند؛ با شمارش سراسری کلاس‌بندی یکی نیست. نیروهای اداری از تخصیص‌های فعال همان پروفایل‌هاست.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
            <Chip color="primary" label={`کل آموزشی مدارس دارای پروفایل تخصیص: ${(personnel.totalEducationalPersonnel ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="info" label={`هنرآموز مدارس دارای پروفایل تخصیص: ${(personnel.artTeachers ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="secondary" label={`استادکار مدارس دارای پروفایل تخصیص: ${(personnel.masterCraftsmen ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="success" label={`کل نیروهای اداری: ${(personnel.totalAdministrativePersonnel ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
          </Stack>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
            <Chip
              variant="outlined"
              color="primary"
              label={`مدیران: ${(personnel.managers?.personnelCount ?? 0).toLocaleString('fa-IR')} نفر · ${(personnel.managers?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`}
              sx={{ fontWeight: 800 }}
            />
            <Chip
              variant="outlined"
              color="info"
              label={`معاونان: ${(personnel.deputies?.personnelCount ?? 0).toLocaleString('fa-IR')} نفر · ${(personnel.deputies?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`}
              sx={{ fontWeight: 800 }}
            />
            <Chip
              variant="outlined"
              color="secondary"
              label={`سایر پست‌ها: ${(personnel.otherAdministrative?.personnelCount ?? 0).toLocaleString('fa-IR')} نفر · ${(personnel.otherAdministrative?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`}
              sx={{ fontWeight: 800 }}
            />
          </Stack>
          <TableContainer sx={{ maxHeight: 320 }}>
            <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
              <TableHead>
                <TableRow>
                  <TableCell>پست اداری</TableCell>
                  <TableCell align="center">تعداد نیرو</TableCell>
                  <TableCell align="center">مجموع ساعت تخصیص‌یافته</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(personnel.administrativePositions ?? []).map((row, index) => (
                  <TableRow key={`${row.position}-${index}`} hover>
                    <TableCell>{adminPositionLabelFa(row.position)}</TableCell>
                    <TableCell align="center">{(row.personnelCount ?? 0).toLocaleString('fa-IR')}</TableCell>
                    <TableCell align="center">
                      {(row.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 })}
                    </TableCell>
                  </TableRow>
                ))}
                {!personnel.administrativePositions?.length ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Typography color="text.secondary" sx={{ py: 2 }}>هنوز تخصیص فعال نیروی اداری ثبت نشده است.</Typography>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ) : null}

      {regionKartabl ? (
        <Paper id="hq-process-section-regionKartabl" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            کارتابل منطقه
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            پروفایل‌هایی که برای بررسی یا تأیید به منطقه ارسال شده‌اند.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Chip color="warning" label={`در انتظار: ${(regionKartabl.pending ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="error" label={`بازگشتی: ${(regionKartabl.returned ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="success" label={`تأیید‌شده: ${(regionKartabl.approved ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip
              variant="outlined"
              label={`نرخ بازگشت: ${toPersianDigits(String(Math.round((regionKartabl.returnRate ?? 0) * 100)))}٪`}
            />
          </Stack>
        </Paper>
      ) : null}

      {hourCap ? (
        <Paper id="hq-process-section-hourCapUtilization" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
            بهره‌برداری از سقف ساعت
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            نسبت ساعات تخصیص‌یافته به سقف مجاز هر پروفایل.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Chip
              color="primary"
              label={`میانگین تخصیص/سقف: ${toPersianDigits(String(Math.round((hourCap.avgAllocatedRatio || 0) * 100)))}٪`}
              sx={{ fontWeight: 800 }}
            />
            <Chip color="warning" label={`نزدیک سقف: ${(hourCap.nearCap ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip
              color="error"
              label={`آماده بدون تخصیص: ${(hourCap.schoolsWithReadyClassesButNoAllocation ?? 0).toLocaleString('fa-IR')}`}
              sx={{ fontWeight: 800 }}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.25, lineHeight: 1.6 }}>
            آستانه نزدیک‌به‌سقف: {toPersianDigits(String(Math.round((hourCap.nearCapRatioThreshold || 0.9) * 100)))}٪
            {' · '}
            میانگین ساعات: {toPersianDigits(String(Math.round(hourCap.avgAllocatedHours || 0)))}
            {' / '}
            سقف: {toPersianDigits(String(Math.round(hourCap.avgTotalCapHours || 0)))}
          </Typography>
        </Paper>
      ) : null}

      {blockers ? (
        <Paper id="hq-process-section-supervisorBlockers" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
            موانع آمادگی مربی
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            مدارسی که کلاس تکمیل‌شده دارند ولی مربی یا سرپرست کلاس ثبت نشده است.
          </Typography>
          <Chip color="warning" label={`مدارس دارای مانع: ${(blockers.schoolCount ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800, mb: 1.5 }} />
          <TableContainer sx={{ maxHeight: 320 }}>
            <Table size="small" stickyHeader sx={hqWorkflowRtlDataTableSx(theme)}>
              <TableHead>
                <TableRow>
                  <TableCell>مدرسه</TableCell>
                  <TableCell>استان / منطقه</TableCell>
                  <TableCell align="center">کلاس‌های فاقد آمادگی مربی</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(blockers.samples ?? []).map((row) => (
                  <TableRow key={row.schoolOrgPath} hover>
                    <TableCell>{row.school || '—'}</TableCell>
                    <TableCell>{[row.province, row.region].filter(Boolean).join(' / ') || '—'}</TableCell>
                    <TableCell align="center">{toPersianDigits(String(row.blockedClasses))}</TableCell>
                  </TableRow>
                ))}
                {!blockers.samples?.length ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      <Typography color="text.secondary" sx={{ py: 2 }}>مانعی یافت نشد.</Typography>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ) : null}
    </>
  );
}

function GradeExtraSection({ data, theme }: { data: HqProcessRichReportData; theme: Theme }) {
  const contracts = data.contracts as
    | {
        classProfile?: {
          titleFa?: string;
          unitFa?: string;
          total?: number;
          done?: number;
          doneLabelFa?: string;
          pending?: number;
          returned?: number;
          notStarted?: number;
          inProgress?: number;
        };
        student?: {
          titleFa?: string;
          unitFa?: string;
          totalInProfiles?: number;
          pass?: number;
          fail?: number;
          undecided?: number;
          withRecordedGrade?: number;
          certificatesIssued?: number;
          certificatesRemaining?: number;
          coverageRate?: number;
        };
      }
    | undefined;
  const sidaExportByBase = (data.sidaExportByBase as
    | Array<{
        key: string;
        labelFa: string;
        descriptionFa?: string;
        baseStudents: number;
        sent: number;
        failed: number;
        awaiting: number;
      }>
    | undefined) ?? [];
  const managerKartabl = data.managerKartabl as
    | { pending?: number; returned?: number; returnRate?: number; approved?: number }
    | undefined;
  const coverage = data.certificateCoverage as
    | {
        passStudents?: number;
        certificatesIssued?: number;
        certificatesRemaining?: number;
        coverageRate?: number;
        profilesWithCertificates?: number;
      }
    | undefined;
  const passFail = data.passFailBreakdown as { pass?: number; fail?: number; undecided?: number } | undefined;
  const coveragePct = coverage?.coverageRate != null ? Math.round(coverage.coverageRate * 100) : 0;
  const studentCoveragePct =
    contracts?.student?.coverageRate != null ? Math.round(contracts.student.coverageRate * 100) : coveragePct;

  const passFailBar = passFail
    ? [
        { name: 'قبول', count: passFail.pass ?? 0 },
        { name: 'مردود', count: passFail.fail ?? 0 },
        { name: 'نامشخص', count: passFail.undecided ?? 0 },
      ].filter((r) => r.count > 0)
    : [];

  const classC = contracts?.classProfile;
  const studentC = contracts?.student;

  return (
    <>
      {classC || studentC ? (
        <Paper id="hq-process-section-contracts" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            کلاس و دانش‌آموز — دو نگاه جدا
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, lineHeight: 1.7 }}>
            اعداد کلاس و دانش‌آموز عمداً یکی نیستند؛ هر کدام جمعیت پایه و واحد شمارش خودش را دارد.
          </Typography>
          <Grid container spacing={1.5}>
            {classC ? (
              <Grid item xs={12} md={6}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', height: '100%' }}>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                    {classC.titleFa ?? 'پروفایل کلاس'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
                    واحد: {classC.unitFa ?? 'پروفایل کلاس'}
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    <Chip color="primary" label={`کل پروفایل: ${(classC.total ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="success" label={`${classC.doneLabelFa ?? 'تأیید مدیر'}: ${(classC.done ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="warning" label={`در دست مدیر: ${(classC.pending ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="error" label={`بازگشتی: ${(classC.returned ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip variant="outlined" label={`شروع‌نشده: ${(classC.notStarted ?? 0).toLocaleString('fa-IR')}`} />
                    <Chip variant="outlined" label={`در جریان: ${(classC.inProgress ?? 0).toLocaleString('fa-IR')}`} />
                  </Stack>
                </Box>
              </Grid>
            ) : null}
            {studentC ? (
              <Grid item xs={12} md={6}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', height: '100%' }}>
                  <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.5 }}>
                    {studentC.titleFa ?? 'هنرجو — نمره و گواهی'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
                    واحد: {studentC.unitFa ?? 'هنرجو'} — داخل پروفایل‌های همین گزارش
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" gap={1}>
                    <Chip color="primary" label={`هنرجو در پروفایل‌ها: ${(studentC.totalInProfiles ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="info" label={`دارای نمره: ${(studentC.withRecordedGrade ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="success" label={`قبول: ${(studentC.pass ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="error" label={`مردود: ${(studentC.fail ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip variant="outlined" label={`بدون نمره: ${(studentC.undecided ?? 0).toLocaleString('fa-IR')}`} />
                    <Chip color="secondary" label={`گواهی صادرشده: ${(studentC.certificatesIssued ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip color="warning" label={`گواهی مانده: ${(studentC.certificatesRemaining ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
                    <Chip variant="outlined" label={`پوشش گواهی: ${toPersianDigits(String(studentCoveragePct))}٪`} />
                  </Stack>
                </Box>
              </Grid>
            ) : null}
          </Grid>
        </Paper>
      ) : null}

      {sidaExportByBase.length ? (
        <Paper id="hq-process-section-sidaExport" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            ارسال نمره به سیدا — روی سه مبنا
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, lineHeight: 1.7 }}>
            برای هر مبنا: ارسال‌شده، مشکل‌دار (خطای سیدا)، و هنوز ارسال‌نشده. مبناها متفاوت‌اند تا انتخاب‌واحد سیدا با جمعیت نمره‌دار قاطی نشود.
          </Typography>
          <TableContainer>
            <Table size="small" sx={hqWorkflowRtlDataTableSx(theme)}>
              <TableHead>
                <TableRow>
                  <TableCell>مبنا</TableCell>
                  <TableCell align="center">جمعیت پایه</TableCell>
                  <TableCell align="center">ارسال‌شده</TableCell>
                  <TableCell align="center">مشکل‌دار</TableCell>
                  <TableCell align="center">ارسال‌نشده</TableCell>
                  <TableCell align="center">٪ ارسال</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sidaExportByBase.map((row) => {
                  const base = row.baseStudents || 0;
                  const sentPct = base > 0 ? Math.round((100 * (row.sent || 0)) / base) : 0;
                  return (
                    <TableRow key={row.key} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>
                          {row.labelFa}
                        </Typography>
                        {row.descriptionFa ? (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.6 }}>
                            {row.descriptionFa}
                          </Typography>
                        ) : null}
                      </TableCell>
                      <TableCell align="center">{base.toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{(row.sent || 0).toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{(row.failed || 0).toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{(row.awaiting || 0).toLocaleString('fa-IR')}</TableCell>
                      <TableCell align="center">{toPersianDigits(String(sentPct))}٪</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ) : null}

      {managerKartabl ? (
        <Paper id="hq-process-section-managerKartabl" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>
            کارتابل مدیر (پروفایل کلاس)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            پرونده‌های ثبت نمره که در انتظار تأیید یا بازبینی مدیر هستند.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Chip color="warning" label={`در دست مدیر: ${(managerKartabl.pending ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="error" label={`بازگشتی: ${(managerKartabl.returned ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="success" label={`تأیید نهایی: ${(managerKartabl.approved ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip
              variant="outlined"
              label={`نرخ بازگشت: ${toPersianDigits(String(Math.round((managerKartabl.returnRate ?? 0) * 100)))}٪`}
            />
          </Stack>
        </Paper>
      ) : null}

      {coverage ? (
        <Paper id="hq-process-section-certificateCoverage" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
            پوشش گواهی (هنرجو)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            پوشش گواهی = تعداد گواهی صادرشده ÷ هنرجویان قبول.
          </Typography>
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Chip color="success" label={`هنرجویان قبول: ${(coverage.passStudents ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="info" label={`گواهی صادرشده: ${(coverage.certificatesIssued ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="warning" label={`گواهی مانده: ${(coverage.certificatesRemaining ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip color="primary" label={`کلاس با گواهی: ${(coverage.profilesWithCertificates ?? 0).toLocaleString('fa-IR')}`} sx={{ fontWeight: 800 }} />
            <Chip variant="outlined" label={`پوشش گواهی: ${toPersianDigits(String(coveragePct))}٪`} />
          </Stack>
        </Paper>
      ) : null}

      {passFail ? (
        <Paper id="hq-process-section-passFail" variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2, scrollMarginTop: 16 }}>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25 }}>
            قبولی / مردودی (هنرجو)
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25, lineHeight: 1.7 }}>
            «نامشخص» یعنی هنوز نمره یا وضعیت قبولی برای هنرجو ثبت نشده است.
          </Typography>
          {passFailBar.length > 0 ? (
            <Box dir="ltr" sx={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={passFailBar}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => v.toLocaleString('fa-IR')} />
                  <RechartsTooltip formatter={(v: number) => v.toLocaleString('fa-IR')} />
                  <Bar dataKey="count" name="هنرجو" fill={theme.palette.success.main} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Typography color="text.secondary">داده‌ای برای نمودار قبولی/مردودی نیست.</Typography>
          )}
        </Paper>
      ) : null}
    </>
  );
}

export const CLASSIFICATION_ANALYTICS_CONFIG: HqProcessAnalyticsReportConfig = {
  processKey: 'classification',
  title: 'کلاس‌بندی — گزارش تحلیلی',
  subtitle: 'آمار کلاس‌های عملیاتی، آمادگی مربی، توزیع وضعیت و روند زمانی به تفکیک استان و محل اجرا',
  cohortLabelFa: 'کل کلاس‌های فعال',
  guideNotesFa: [
    'جمعیت پایهٔ گزارش: کل کلاس‌های فعال در بازهٔ انتخاب‌شده (واحد شمارش = کلاس).',
    'بازهٔ تاریخ و نمودار روند بر اساس تاریخ ایجاد کلاس است؛ با تاریخ ارسال مجوز یکی نیست.',
    'گزارش جامع همان شمارش کلاس را نشان می‌دهد. گزارش عملکردی همپوشانی مجوز↔کلاس است (هر مجوز حداکثر یک‌بار) و ممکن است با این اعداد فرق کند.',
    'فیلتر و توزیع «نوع مدرسه» مثل گزارش مجوز از نوع مدرسهٔ سازمانی است (پسرانه/دخترانه/مختلط)، نه جنسیت تک هنرجو.',
    '«فاقد آمادگی مربی» یعنی کلاس تکمیل‌شده ولی مربی یا سرپرست کلاس ثبت نشده است.',
    'هنرآموز و استادکار از شناسه‌های یکتای مربی ثبت‌شده روی کلاس محاسبه می‌شوند؛ ورود نمره از پروفایل نمره محلی خوانده می‌شود.',
  ],
  Icon: ClassOutlinedIcon,
  mapReportKind: 'classification',
  fetchReport: fetchHqClassificationRichReport,
  filters: { locationScope: true, periodType: true, majorId: true, studentGender: true },
  statusLabel: safeClassificationStatusFa,
  distributionTitles: SHARED_DISTRIBUTION_TITLES,
  distributionGroups: [CLASSIFICATION_ATTRIBUTE_GROUP, WORKFLOW_GROUP],
  workflowDistributionTitle: 'وضعیت در گردش‌کار (تقریبی)',
  workflowDistributionSubtitle: 'وضعیت‌های میانی در «سایر مراحل» جمع می‌شوند.',
  workflowAggregateSegments: classificationWorkflowAggregateSegments,
  timeSeriesLabel: 'کلاس‌ها',
  territoryTableCaption: 'مرتب‌شده بر اساس بیشترین کلاس؛ درصد تکمیل نسبت به همان ردیف.',
  territoryLabels: {
    total: 'کل کلاس‌ها',
    primary: 'تکمیل‌شده',
    secondary: 'در جریان',
    tertiary: 'پیش‌نویس',
    quaternary: 'فاقد مربی',
  },
  sections: [
    { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
    { id: 'distributions', titleFa: 'توزیع‌ها' },
    { id: 'statusFunnel', titleFa: 'وضعیت گردش‌کار' },
    { id: 'map', titleFa: 'نقشه استان‌ها' },
    { id: 'timeSeries', titleFa: 'روند زمانی' },
    { id: 'territory', titleFa: 'تفکیک منطقه‌ای' },
    { id: 'mentorCoverage', titleFa: 'پوشش مربی و ورود نمره' },
    { id: 'mentorReadiness', titleFa: 'آمادگی مربی در کلاس' },
  ],
  statTiles: (data, theme) => {
    const overview = data.overview as {
      total?: number;
      complete?: number;
      inProgress?: number;
      missingSupervisor?: number;
      classesWithMentor?: number;
      classesWithoutMentor?: number;
      artTeachers?: number;
      masterCraftsmen?: number;
      gradeEntryCompleted?: number;
      gradeEntryRemaining?: number;
      totalStudents?: number;
    } | undefined;
    const summary = data.summary as { draft?: number } | undefined;
    const total = overview?.total ?? 0;
    return [
      { title: 'کل کلاس‌ها', value: total, subtitle: 'جمعیت پایهٔ گزارش', accent: theme.palette.primary.main },
      { title: 'تکمیل‌شده', value: overview?.complete ?? 0, subtitle: `${pct(overview?.complete ?? 0, total)}٪`, accent: theme.palette.success.main },
      { title: 'در جریان', value: overview?.inProgress ?? 0, subtitle: `${pct(overview?.inProgress ?? 0, total)}٪`, accent: theme.palette.warning.main },
      { title: 'پیش‌نویس', value: summary?.draft ?? 0, subtitle: `${pct(summary?.draft ?? 0, total)}٪`, accent: theme.palette.secondary.main },
      { title: 'جمع هنرجویان', value: overview?.totalStudents ?? 0, accent: theme.palette.grey[700] },
      { title: 'کلاس با مربی', value: overview?.classesWithMentor ?? 0, subtitle: `${pct(overview?.classesWithMentor ?? 0, total)}٪`, accent: theme.palette.success.dark },
      { title: 'کلاس بدون مربی', value: overview?.classesWithoutMentor ?? 0, subtitle: `${pct(overview?.classesWithoutMentor ?? 0, total)}٪`, accent: theme.palette.error.main },
      { title: 'هنرآموز', value: overview?.artTeachers ?? 0, subtitle: 'نیروی یکتای تخصیص‌یافته', accent: theme.palette.info.main },
      { title: 'استادکار', value: overview?.masterCraftsmen ?? 0, subtitle: 'نیروی یکتای تخصیص‌یافته', accent: theme.palette.secondary.dark },
      { title: 'ورود نمره تکمیل‌شده', value: overview?.gradeEntryCompleted ?? 0, subtitle: `${pct(overview?.gradeEntryCompleted ?? 0, total)}٪ از کلاس‌ها`, accent: theme.palette.success.main },
      { title: 'ورود نمره مانده', value: overview?.gradeEntryRemaining ?? 0, subtitle: `${pct(overview?.gradeEntryRemaining ?? 0, total)}٪ از کلاس‌ها`, accent: theme.palette.warning.dark },
    ];
  },
  processExtraSection: ClassificationExtraSection,
};

export const STAFF_ASSIGNMENT_ANALYTICS_CONFIG: HqProcessAnalyticsReportConfig = {
  processKey: 'staff-assignment',
  title: 'تخصیص نیروی اداری — گزارش تحلیلی',
  subtitle: 'قیف وضعیت، کارتابل منطقه، سقف ساعت، روند زمانی و تفکیک جغرافیایی پروفایل‌ها',
  cohortLabelFa: 'پروفایل‌های تخصیص',
  guideNotesFa: [
    'هر پروفایل = یک مدرسه در یک سال تحصیلی برای تخصیص نیروی اداری.',
    'فیلترهای این گزارش: قلمرو، سال تحصیلی، وضعیت گردش‌کار و بازهٔ زمانی — رشته، نوع مدرسه، محل اجرا و نوع دوره معنا ندارند و نمایش داده نمی‌شوند.',
    'شاخص‌های کلیدی از کل جمعیت فیلترشده محاسبه می‌شود.',
    'جدول تفکیک قلمرو: ابتدا استان‌ها؛ با کلیک روی استان مناطق همان استان، و با کلیک روی منطقه مدارس همان منطقه بارگذاری می‌شود.',
    'هنرآموز و استادکار این گزارش فقط برای مدارس دارای پروفایل تخصیص اداری است (کلاس‌های همان مدرسه/سال)؛ با شمارش سراسری صفحهٔ کلاس‌بندی یکی نیست.',
    'نیروهای اداری از تخصیص‌های فعال محلی خوانده می‌شوند؛ نام استان بعد از aggregate و فقط برای برچسب‌گذاری از Base Entity گرفته می‌شود.',
  ],
  Icon: AssignmentIndOutlinedIcon,
  mapReportKind: 'staff_assignment',
  fetchReport: fetchHqStaffAssignmentRichReport,
  filters: { workflowStatus: true, workflowStatusOptions: STAFF_WORKFLOW_OPTIONS },
  statusLabel: safeStaffStatusFa,
  distributionTitles: {
    status: { title: 'وضعیت گردش‌کار', valueUnit: 'پروفایل', subtitle: 'مرحلهٔ فعلی هر پروفایل' },
    academicYear: { title: 'سال تحصیلی', valueUnit: 'پروفایل' },
  },
  distributionGroups: [
    { overline: 'ویژگی‌های پروفایل', dimensions: ['academicYear'] },
    WORKFLOW_GROUP,
  ],
  workflowDistributionTitle: 'وضعیت در گردش‌کار (تقریبی)',
  workflowDistributionSubtitle: 'وضعیت‌های میانی در «سایر مراحل» جمع می‌شوند.',
  workflowAggregateSegments: staffWorkflowAggregateSegments,
  timeSeriesLabel: 'پروفایل‌ها',
  territoryTableCaption: 'مرتب‌شده بر اساس بیشترین پروفایل؛ درصد تأیید نسبت به همان ردیف.',
  territoryLabels: {
    total: 'پروفایل‌ها',
    primary: 'تأیید / قفل',
    secondary: 'در گردش',
    tertiary: 'بازگشتی منطقه',
    quaternary: 'کارتابل منطقه',
  },
  sections: [
    { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
    { id: 'distributions', titleFa: 'توزیع‌ها' },
    { id: 'statusFunnel', titleFa: 'قیف وضعیت' },
    { id: 'map', titleFa: 'نقشه استان‌ها' },
    { id: 'timeSeries', titleFa: 'روند زمانی' },
    { id: 'territory', titleFa: 'تفکیک منطقه‌ای' },
    { id: 'personnelComposition', titleFa: 'ترکیب نیرو — مدارس دارای پروفایل' },
    { id: 'regionKartabl', titleFa: 'کارتابل منطقه' },
    { id: 'hourCapUtilization', titleFa: 'سقف ساعت' },
    { id: 'supervisorBlockers', titleFa: 'موانع مربی' },
  ],
  statTiles: (data, theme) => {
    const totals = (data.totals ?? data.summary) as {
      profiles?: number;
      adminLines?: number;
      submittedToRegion?: number;
      regionReturned?: number;
      locked?: number;
    } | undefined;
    const personnel = data.personnelComposition as {
      totalEducationalPersonnel?: number;
      artTeachers?: number;
      masterCraftsmen?: number;
      totalAdministrativePersonnel?: number;
      managers?: { personnelCount?: number; allocatedHours?: number };
      deputies?: { personnelCount?: number; allocatedHours?: number };
      otherAdministrative?: { personnelCount?: number; allocatedHours?: number };
    } | undefined;
    const profiles = totals?.profiles ?? 0;
    const schoolProfileScope = 'مدارس دارای پروفایل تخصیص';
    return [
      { title: 'پروفایل‌ها', value: profiles, subtitle: 'جمعیت پایهٔ گزارش', accent: theme.palette.primary.main },
      {
        title: 'کل آموزشی مدارس دارای پروفایل تخصیص',
        value: personnel?.totalEducationalPersonnel ?? 0,
        subtitle: schoolProfileScope,
        accent: theme.palette.primary.dark,
      },
      {
        title: 'هنرآموز مدارس دارای پروفایل تخصیص',
        value: personnel?.artTeachers ?? 0,
        subtitle: schoolProfileScope,
        accent: theme.palette.info.main,
      },
      {
        title: 'استادکار مدارس دارای پروفایل تخصیص',
        value: personnel?.masterCraftsmen ?? 0,
        subtitle: schoolProfileScope,
        accent: theme.palette.secondary.main,
      },
      { title: 'کل نیروهای اداری', value: personnel?.totalAdministrativePersonnel ?? 0, subtitle: `${(totals?.adminLines ?? 0).toLocaleString('fa-IR')} ردیف تخصیص`, accent: theme.palette.success.dark },
      {
        title: 'مدیران',
        value: personnel?.managers?.personnelCount ?? 0,
        subtitle: `${(personnel?.managers?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`,
        accent: theme.palette.primary.main,
      },
      {
        title: 'معاونان',
        value: personnel?.deputies?.personnelCount ?? 0,
        subtitle: `${(personnel?.deputies?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`,
        accent: theme.palette.info.dark,
      },
      {
        title: 'سایر پست‌های اداری',
        value: personnel?.otherAdministrative?.personnelCount ?? 0,
        subtitle: `${(personnel?.otherAdministrative?.allocatedHours ?? 0).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} ساعت`,
        accent: theme.palette.secondary.dark,
      },
      { title: 'در کارتابل منطقه', value: totals?.submittedToRegion ?? 0, subtitle: `${pct(totals?.submittedToRegion ?? 0, profiles)}٪`, accent: theme.palette.warning.main },
      { title: 'بازگشتی منطقه', value: totals?.regionReturned ?? 0, subtitle: `${pct(totals?.regionReturned ?? 0, profiles)}٪`, accent: theme.palette.error.main },
      { title: 'قفل‌شده / تأیید', value: totals?.locked ?? 0, subtitle: `${pct(totals?.locked ?? 0, profiles)}٪`, accent: theme.palette.success.main },
    ];
  },
  processExtraSection: StaffExtraSection,
};

export const GRADE_CERTIFICATE_ANALYTICS_CONFIG: HqProcessAnalyticsReportConfig = {
  processKey: 'grade-certificate',
  title: 'ثبت نمره و گواهینامه — گزارش تحلیلی',
  subtitle: 'قیف وضعیت ثبت نمره، پوشش گواهی، قبولی/مردودی و روند زمانی به تفکیک استان',
  cohortLabelFa: 'پروفایل کلاس',
  guideNotesFa: [
    'دو نگاه جدا در همین صفحه: پروفایل کلاس (تأیید مدیر) و هنرجو (نمره، گواهی، سیدا).',
    'فیلتر رشته، نوع دوره، پایه، نوع مدرسه و محل اجرا روی همهٔ شاخص‌های این صفحه اعمال می‌شود.',
    'ارسال به سیدا روی سه مبنا است: دارای نمره قبول/مردود، همهٔ هنرجویان کلاس‌های دارای پروفایل، انتخاب‌واحد سیدا.',
    'فقط کلاس‌های کلاس‌بندی‌شده که پروفایل ثبت نمره دارند در قیف کلاس لحاظ می‌شوند.',
    'پوشش گواهی = تعداد گواهی صادرشده ÷ هنرجویان قبول.',
  ],
  Icon: WorkspacePremiumOutlinedIcon,
  mapReportKind: 'grade_certificate',
  fetchReport: fetchHqGradeCertificateRichReport,
  filters: {
    locationScope: true,
    periodType: true,
    majorId: true,
    grade: true,
    studentGender: true,
    workflowStatus: true,
    workflowStatusOptions: GRADE_WORKFLOW_OPTIONS,
  },
  statusLabel: safeGradeStatusFa,
  distributionTitles: {
    ...SHARED_DISTRIBUTION_TITLES,
    schoolType: {
      title: 'نوع مدرسه (جنسیت)',
      valueUnit: 'پروفایل',
      subtitle: 'بر اساس نوع مدرسه در اطلاعات سازمانی — پسرانه / دخترانه / مختلط',
    },
  },
  distributionGroups: [GRADE_ATTRIBUTE_GROUP, WORKFLOW_GROUP],
  workflowDistributionTitle: 'وضعیت در گردش‌کار (تقریبی)',
  workflowDistributionSubtitle: 'وضعیت‌های میانی در «سایر مراحل» جمع می‌شوند.',
  workflowAggregateSegments: gradeWorkflowAggregateSegments,
  timeSeriesLabel: 'پروفایل کلاس',
  territoryTableCaption: 'مرتب‌شده بر اساس بیشترین پروفایل؛ درصد تأیید مدیر نسبت به همان ردیف.',
  territoryLabels: {
    total: 'پروفایل کلاس',
    primary: 'تأیید مدیر',
    secondary: 'در جریان',
    tertiary: 'بازگشتی',
    quaternary: 'کارتابل مدیر',
  },
  sections: [
    { id: 'overview', titleFa: 'شاخص‌های کلیدی' },
    { id: 'contracts', titleFa: 'کلاس و دانش‌آموز' },
    { id: 'sidaExport', titleFa: 'ارسال به سیدا' },
    { id: 'distributions', titleFa: 'توزیع جمعیت' },
    { id: 'majorsTable', titleFa: 'جدول رشته‌ها' },
    { id: 'statusFunnel', titleFa: 'قیف وضعیت' },
    { id: 'map', titleFa: 'نقشه استان‌ها' },
    { id: 'timeSeries', titleFa: 'روند زمانی' },
    { id: 'territory', titleFa: 'تفکیک منطقه‌ای' },
    { id: 'managerKartabl', titleFa: 'کارتابل مدیر' },
    { id: 'certificateCoverage', titleFa: 'پوشش گواهی' },
    { id: 'passFail', titleFa: 'قبولی / مردودی' },
  ],
  statTiles: (data, theme) => {
    const overview = (data.overview ?? data.summary) as {
      totalProfiles?: number;
      totalStudents?: number;
      managerApproved?: number;
      pendingManagerReview?: number;
      returnedToRoles?: number;
      certificatesIssued?: number;
      certificatesRemaining?: number;
      passStudents?: number;
      failStudents?: number;
      notStarted?: number;
    } | undefined;
    const sidaEnrollment = (
      (data.sidaExportByBase as Array<{ key: string; baseStudents?: number; sent?: number }> | undefined) ?? []
    ).find((r) => r.key === 'sidaEnrollment');
    const total = overview?.totalProfiles ?? 0;
    const graded = (overview?.passStudents ?? 0) + (overview?.failStudents ?? 0);
    return [
      { title: 'پروفایل کلاس', value: total, subtitle: 'جمعیت پایهٔ گردش‌کار نمره', accent: theme.palette.primary.main },
      { title: 'تأیید نهایی مدیر', value: overview?.managerApproved ?? 0, subtitle: `${pct(overview?.managerApproved ?? 0, total)}٪ پروفایل`, accent: theme.palette.success.main },
      { title: 'در دست مدیر', value: overview?.pendingManagerReview ?? 0, subtitle: 'پروفایل کلاس', accent: theme.palette.warning.main },
      { title: 'هنرجو در پروفایل‌ها', value: overview?.totalStudents ?? 0, subtitle: 'بر پایه هنرجو', accent: theme.palette.grey[700] },
      { title: 'هنرجوی دارای نمره', value: graded, subtitle: 'قبول + مردود', accent: theme.palette.info.main },
      { title: 'قبول / مردود', value: overview?.passStudents ?? 0, subtitle: `مردود: ${(overview?.failStudents ?? 0).toLocaleString('fa-IR')}`, accent: theme.palette.success.dark },
      { title: 'گواهی صادرشده', value: overview?.certificatesIssued ?? 0, subtitle: `${pct(overview?.certificatesIssued ?? 0, overview?.passStudents ?? 0)}٪ از قبول‌شدگان`, accent: theme.palette.secondary.main },
      {
        title: 'انتخاب‌واحد سیدا',
        value: sidaEnrollment?.baseStudents ?? 0,
        subtitle: `ارسال‌شده: ${(sidaEnrollment?.sent ?? 0).toLocaleString('fa-IR')}`,
        accent: theme.palette.primary.dark,
      },
    ];
  },
  processExtraSection: GradeExtraSection,
};

export function distributionRowsToSegments(
  rows: HqProcessDistributionRow[],
  dimension: string,
  theme: Theme,
  labelFn?: (key: string, label: string) => string,
): import('./HqAnalyticsDistributionCard').AnalyticsDistributionSegment[] {
  const palette = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.info.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
  ];
  const dimRows = rows.filter((r) => r.dimension === dimension);
  return dimRows.map((r, idx) => ({
    name: labelFn ? labelFn(r.key, r.label) : r.label || r.key,
    value: r.count,
    fill: palette[idx % palette.length],
    isUnknown: r.key === 'unknown' || r.label === 'نامشخص' || r.key === 'UNKNOWN',
  }));
}

/** برای کارت توزیع رشته: N مورد برتر + «سایر» */
export function collapseTopNWithOther(
  segments: import('./HqAnalyticsDistributionCard').AnalyticsDistributionSegment[],
  topN: number,
  otherLabel: string,
  otherFill: string,
): import('./HqAnalyticsDistributionCard').AnalyticsDistributionSegment[] {
  const ranked = [...segments]
    .filter((s) => s.value > 0)
    .sort((a, b) => {
      if (!!a.isUnknown !== !!b.isUnknown) return a.isUnknown ? 1 : -1;
      return b.value - a.value;
    });
  const known = ranked.filter((s) => !s.isUnknown);
  const unknown = ranked.filter((s) => s.isUnknown);
  if (known.length <= topN) return [...known, ...unknown];
  const top = known.slice(0, topN);
  const restSum = known.slice(topN).reduce((s, x) => s + x.value, 0);
  const out = [...top];
  if (restSum > 0) out.push({ name: otherLabel, value: restSum, fill: otherFill });
  out.push(...unknown);
  return out;
}

export function resolveProcessDistributionLabel(
  dimension: string,
  statusLabel: (key: string) => string,
): (key: string, label: string) => string {
  return processDistributionLabelFn(dimension as ProcessDistributionDimension, statusLabel);
}

export { academicYearDistributionLabel, locationScopeDistributionLabel } from './hqProcessAnalyticsLabels';
