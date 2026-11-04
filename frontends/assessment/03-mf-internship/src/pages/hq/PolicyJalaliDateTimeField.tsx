import { Stack, TextField, Typography } from '@mui/material';
import {
  gregorianYmdFromParts,
  isoUtcFromTehranGregorianWall,
  tehranWallPartsFromIso,
} from '../../utils/tehranPolicyInstant';

export function PolicyJalaliDateTimeField({
  label,
  valueIso,
  onIsoChange,
  error,
  disabled,
}: {
  label: string;
  valueIso: string;
  onIsoChange: (iso: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const parts = tehranWallPartsFromIso(valueIso);
  const dateValue = parts ? gregorianYmdFromParts(parts.gy, parts.gm, parts.gd) : '';

  return (
    <Stack spacing={1}>
      <Typography variant="caption" color="text.secondary">
        {label} (تقویم میلادی + ساعت رسمی ایران)
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <TextField
          type="date"
          size="small"
          label="تاریخ"
          value={dateValue}
          disabled={disabled}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) {
              onIsoChange('');
              return;
            }
            const [gy, gm, gd] = v.split('-').map(Number);
            const p = tehranWallPartsFromIso(valueIso);
            onIsoChange(isoUtcFromTehranGregorianWall(gy, gm, gd, p?.hour ?? 0, p?.minute ?? 0));
          }}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 160 }}
        />
        <TextField
          type="number"
          size="small"
          label="ساعت"
          value={parts?.hour ?? 0}
          disabled={disabled}
          inputProps={{ min: 0, max: 23 }}
          onChange={(e) => {
            const p = tehranWallPartsFromIso(valueIso);
            if (!p) return;
            onIsoChange(isoUtcFromTehranGregorianWall(p.gy, p.gm, p.gd, Number(e.target.value), p.minute));
          }}
          sx={{ width: 90 }}
        />
        <TextField
          type="number"
          size="small"
          label="دقیقه"
          value={parts?.minute ?? 0}
          disabled={disabled}
          inputProps={{ min: 0, max: 59 }}
          onChange={(e) => {
            const p = tehranWallPartsFromIso(valueIso);
            if (!p) return;
            onIsoChange(isoUtcFromTehranGregorianWall(p.gy, p.gm, p.gd, p.hour, Number(e.target.value)));
          }}
          sx={{ width: 90 }}
        />
      </Stack>
      {error ? (
        <Typography variant="caption" color="error">
          {error}
        </Typography>
      ) : null}
    </Stack>
  );
}
