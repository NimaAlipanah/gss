import { Typography, type SxProps, type Theme } from '@mui/material';

const ORG_GENERAL_PREFIX_RE =
  /^اداره\s+کل(?:\s+آ\.?\s*پ\.?|(?:\s+آموزش\s+و\s+پرورش)?)\s+/u;
const ORG_REGION_PREFIX_RE =
  /^اداره\s+(?:کل\s+)?(?:آ\.?\s*پ\.?|آموزش\s+و\s+پرورش)\s+(?:ناحیه|منطقه)\s+/u;

function normalizeTerritoryLabel(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ');
}

function canonicalTerritoryDisplayName(raw: string): string {
  let s = normalizeTerritoryLabel(raw);
  s = s.replace(ORG_REGION_PREFIX_RE, '');
  s = s.replace(ORG_GENERAL_PREFIX_RE, '');
  return s.replace(/^استان\s+/u, '');
}

export function organTerritoryTitle(name?: string | null, emptyLabel = '—'): string {
  const n = String(name ?? '').trim();
  if (!n) return emptyLabel;
  const cleaned = canonicalTerritoryDisplayName(n);
  return cleaned || n;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function formatOrganUnitCode(localId?: string | null): string | null {
  const id = String(localId ?? '').trim();
  if (!id) return null;
  return id.replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

export function OrganUnitCodeCaption({
  localId,
  sx,
}: {
  localId?: string | null;
  sx?: SxProps<Theme>;
}) {
  const code = formatOrganUnitCode(localId);
  if (!code) return null;
  return (
    <Typography variant="caption" color="text.secondary" component="div" sx={sx}>
      کد واحد: {code}
    </Typography>
  );
}
