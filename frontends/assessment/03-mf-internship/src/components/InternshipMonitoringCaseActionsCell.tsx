import { IconButton, Stack, Tooltip } from '@mui/material';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import type { InternshipMonitoringCaseRow } from '../api/monitoring';
import { openInternshipPermitPrint } from '../api/permitVerification';

export function isIssuedInternshipPermitRow(row: InternshipMonitoringCaseRow): boolean {
  const status = String(row.status || '').trim().toUpperCase();
  if (status !== 'ISSUED' && status !== 'COMPLETED' && status !== 'NO_PERMIT_REQUIRED') return false;
  return Boolean(String(row.caseId || '').trim() && String(row.itemId || '').trim());
}

export function InternshipMonitoringCaseActionsCell({
  row,
  onOpenTimeline,
}: {
  row: InternshipMonitoringCaseRow;
  onOpenTimeline: (instanceId: string) => void;
}) {
  const canPrint = isIssuedInternshipPermitRow(row);

  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="center"
      gap={0.25}
      sx={{ flexWrap: 'nowrap', minWidth: canPrint ? 72 : 40 }}
    >
      <Tooltip title="تایم‌لاین گردش کار">
        <IconButton
          size="small"
          color="primary"
          aria-label="تایم‌لاین گردش کار"
          onClick={() => onOpenTimeline(row.instanceId)}
        >
          <TimelineOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      {canPrint ? (
        <Tooltip title="چاپ مجوز">
          <IconButton
            size="small"
            color="primary"
            aria-label="چاپ مجوز"
            onClick={() =>
              openInternshipPermitPrint({
                caseId: String(row.caseId),
                itemId: String(row.itemId),
              })
            }
          >
            <PrintOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : null}
    </Stack>
  );
}
