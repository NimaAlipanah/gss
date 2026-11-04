import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  HQ_ANALYTICS_ACCESS_REPORTS,
  HQ_ANALYTICS_ACCESS_REPORT_LABELS,
  HQ_ANALYTICS_ACCESS_ROLES,
  HQ_ANALYTICS_ACCESS_ROLE_LABELS,
  HQ_ANALYTICS_DEPTH_LABELS,
  type HqAnalyticsAccessPolicy,
  type HqAnalyticsAccessReport,
  type HqAnalyticsAccessRole,
  type HqAnalyticsDepth,
  type HqAnalyticsReportGrant,
} from '../../api/hqAnalyticsAccess';

const DEPTHS: HqAnalyticsDepth[] = ['summary', 'region', 'school'];

function patchGrant(
  policy: HqAnalyticsAccessPolicy,
  role: HqAnalyticsAccessRole,
  report: HqAnalyticsAccessReport,
  patch: Partial<HqAnalyticsReportGrant>,
): HqAnalyticsAccessPolicy {
  return {
    byRole: {
      ...policy.byRole,
      [role]: {
        ...policy.byRole[role],
        [report]: { ...policy.byRole[role][report], ...patch },
      },
    },
  };
}

export function HqAnalyticsAccessPolicySection({
  policy,
  onChange,
}: {
  policy: HqAnalyticsAccessPolicy;
  onChange: (next: HqAnalyticsAccessPolicy) => void;
}) {
  return (
    <Stack gap={1.5}>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
        مدیر اپ همیشه به همهٔ گزارش‌ها تا سطح مدرسه دسترسی دارد. برای هر کارشناس می‌توانید گزارش را ببندید
        (پنهان در منو یا غیرفعال) و سقف لایه را تعیین کنید. پیش‌فرض پایین است: منطقه فقط دادهٔ منطقهٔ خودش،
        استان جمع استان به‌علاوهٔ مناطق خودش، ستاد فقط جمع استان‌ها. فیلتر و آدرس مستقیم هم از همین سقف رد نمی‌شوند.
      </Typography>
      {HQ_ANALYTICS_ACCESS_ROLES.map((role) => (
        <Stack key={role} gap={1}>
          <Typography variant="subtitle2" fontWeight={800}>
            {HQ_ANALYTICS_ACCESS_ROLE_LABELS[role]}
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>گزارش</TableCell>
                <TableCell align="center">باز</TableCell>
                <TableCell>اگر بسته باشد</TableCell>
                <TableCell>تا کدام لایه</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {HQ_ANALYTICS_ACCESS_REPORTS.map((report) => {
                const grant = policy.byRole[role][report];
                return (
                  <TableRow key={report}>
                    <TableCell>{HQ_ANALYTICS_ACCESS_REPORT_LABELS[report]}</TableCell>
                    <TableCell align="center">
                      <Switch
                        checked={grant.enabled}
                        onChange={(_, checked) => onChange(patchGrant(policy, role, report, { enabled: checked }))}
                        inputProps={{ 'aria-label': `${HQ_ANALYTICS_ACCESS_ROLE_LABELS[role]} ${HQ_ANALYTICS_ACCESS_REPORT_LABELS[report]}` }}
                      />
                    </TableCell>
                    <TableCell>
                      <FormControl size="small" fullWidth disabled={grant.enabled}>
                        <InputLabel>نمایش در منو</InputLabel>
                        <Select
                          label="نمایش در منو"
                          value={grant.closedPresentation}
                          onChange={(e) =>
                            onChange(
                              patchGrant(policy, role, report, {
                                closedPresentation: e.target.value === 'disabled' ? 'disabled' : 'hidden',
                              }),
                            )
                          }
                        >
                          <MenuItem value="hidden">در سایدبار نیاید</MenuItem>
                          <MenuItem value="disabled">در سایدبار غیرفعال باشد</MenuItem>
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell>
                      <FormControl size="small" fullWidth disabled={!grant.enabled}>
                        <InputLabel>لایه</InputLabel>
                        <Select
                          label="لایه"
                          value={grant.maxDepth}
                          onChange={(e) =>
                            onChange(
                              patchGrant(policy, role, report, {
                                maxDepth: DEPTHS.includes(e.target.value as HqAnalyticsDepth)
                                  ? (e.target.value as HqAnalyticsDepth)
                                  : 'summary',
                              }),
                            )
                          }
                        >
                          {DEPTHS.map((depth) => (
                            <MenuItem key={depth} value={depth}>
                              {HQ_ANALYTICS_DEPTH_LABELS[depth]}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Stack>
      ))}
    </Stack>
  );
}
