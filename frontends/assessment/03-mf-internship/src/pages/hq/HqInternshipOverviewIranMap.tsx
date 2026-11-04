import { useMemo, useState } from 'react';
import { Box, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import { geoCentroid } from 'd3-geo';
import { ComposableMap, Geographies, Geography, ZoomableGroup } from 'react-simple-maps';
import {
  canonicalGeoName,
  normalizeProvinceLabel,
  normalizeProvincePath,
  provincePathsForGeoFa,
  stripLeadingOstan,
} from '../../utils/hqIranProvinceMapMatch';
import { iranMacroBaseFillForGadm, provinceFaFromGadmName } from './hqIranMapMacroZones';
import type { OverviewTerritoryRow } from './hqInternshipOverviewAdapter';
import { overviewCardSx, OVERVIEW_NUMERIC_FONT } from './hqInternshipOverviewUi';
import iranProvincesGadm from '../../assets/maps/iran-provinces-gadm41.json';

const IRAN_PROVINCES_GEOGRAPHY = iranProvincesGadm as object;

export type OverviewMapMetric = 'students' | 'classes';

const METRIC_OPTIONS: Array<{ value: OverviewMapMetric; label: string }> = [
  { value: 'students', label: 'دانش‌آموزان' },
  { value: 'classes', label: 'کلاس‌های ایجادشده' },
];

const HEAT = ['#E8EEF5', '#C5DCF5', '#7EB3E8', '#3B82D6', '#1D5FAF'];
const LAND_STROKE = '#FFFFFF';
const SELECT_STROKE = '#1D4ED8';

function metricValue(row: OverviewTerritoryRow | undefined, metric: OverviewMapMetric): number {
  if (!row) return 0;
  return row[metric] || 0;
}

function formatMetric(value: number, _metric: OverviewMapMetric): string {
  return value.toLocaleString('fa-IR');
}

function bucketFor(value: number, max: number): number {
  if (!Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  const t = value / max;
  if (t <= 0.25) return 1;
  if (t <= 0.5) return 2;
  if (t <= 0.75) return 3;
  return 4;
}

function emptyProvinceRow(nameFa: string, path: string): OverviewTerritoryRow {
  return {
    id: path,
    name: nameFa,
    path,
    classes: 0,
    students: 0,
    placed: 0,
    classified: 0,
    permitsIssued: 0,
    gradesRecorded: 0,
  };
}

function matchTerritory(nameFa: string, rows: OverviewTerritoryRow[]): OverviewTerritoryRow | undefined {
  const orgPaths = new Set(provincePathsForGeoFa(nameFa).map((p) => normalizeProvincePath(p)));
  const byPath = rows.find((row) => orgPaths.has(normalizeProvincePath(row.path)));
  if (byPath) return byPath;

  const canon = canonicalGeoName(nameFa);
  const short = stripLeadingOstan(normalizeProvinceLabel(nameFa));
  return rows.find((row) => {
    const n = canonicalGeoName(row.name);
    const s = stripLeadingOstan(normalizeProvinceLabel(row.name));
    return n === canon || s === short;
  });
}

function resolveProvinceRow(nameFa: string, rows: OverviewTerritoryRow[]): OverviewTerritoryRow {
  const matched = matchTerritory(nameFa, rows);
  if (matched) return matched;
  const path = provincePathsForGeoFa(nameFa)[0] || nameFa;
  return emptyProvinceRow(nameFa, path);
}

/** مسیرهای تهران روی نقشه (تهران + شهرستان‌های تهران) → یک پلیگان */
const TEHRAN_MAP_PATHS = new Set(
  ['IR2O2O8', 'IR2O2O9'].map((p) => normalizeProvincePath(p)),
);

function isProvinceSelected(nameFa: string, selectedPath?: string): boolean {
  if (!selectedPath) return false;
  const selected = normalizeProvincePath(selectedPath);
  if (!selected) return false;
  // فقط با مسیرهای همان جغرافیا — نه rowPath دادهٔ فیلترشده (جلوگیری از چندسلکتی اشتباه)
  if (provincePathsForGeoFa(nameFa).some((p) => normalizeProvincePath(p) === selected)) return true;
  if (canonicalGeoName(nameFa) === 'تهران' && TEHRAN_MAP_PATHS.has(selected)) return true;
  return false;
}

export function HqInternshipOverviewIranMap({
  rows,
  selectedPath,
  onSelect,
}: {
  rows: OverviewTerritoryRow[];
  selectedPath?: string;
  onSelect: (row: OverviewTerritoryRow) => void;
}) {
  const [metric, setMetric] = useState<OverviewMapMetric>('students');
  const [hoverName, setHoverName] = useState<string | null>(null);
  const [position, setPosition] = useState<{ coordinates: [number, number]; zoom: number }>({
    coordinates: [53.5, 32.6],
    zoom: 1,
  });
  const max = useMemo(
    () => rows.reduce((m, r) => Math.max(m, metricValue(r, metric)), 0),
    [rows, metric],
  );
  const hoverRow = hoverName ? matchTerritory(hoverName, rows) : undefined;
  const legend =
    max > 0
      ? [
          { color: HEAT[4], label: `بیش از ${formatMetric(max * 0.75, metric)}` },
          { color: HEAT[3], label: `${formatMetric(max * 0.5, metric)}–${formatMetric(max * 0.75, metric)}` },
          { color: HEAT[2], label: `${formatMetric(max * 0.25, metric)}–${formatMetric(max * 0.5, metric)}` },
          { color: HEAT[1], label: 'کمتر از این بازه' },
        ]
      : [{ color: HEAT[0], label: 'بدون داده' }];

  return (
    <Paper elevation={0} sx={{ ...overviewCardSx, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: 2, pt: 1.75, pb: 1 }} flexWrap="wrap">
        <Stack direction="row" alignItems="center" gap={0.75}>
          <Typography variant="subtitle1" fontWeight={800} sx={{ color: '#0F172A' }}>
            وضعیت استان‌ها و مناطق
          </Typography>
          <Tooltip title="رنگ استان‌ها بر اساس شاخص انتخاب‌شده است. کلیک، محدودهٔ داشبورد را محدود می‌کند.">
            <InfoOutlinedIcon sx={{ fontSize: 16, color: '#94A3B8' }} />
          </Tooltip>
        </Stack>
        <Stack direction="row" gap={0.25} flexWrap="wrap">
          {METRIC_OPTIONS.map((o) => {
            const active = metric === o.value;
            return (
              <Box
                key={o.value}
                component="button"
                type="button"
                onClick={() => setMetric(o.value)}
                sx={{
                  border: 0,
                  bgcolor: 'transparent',
                  cursor: 'pointer',
                  px: 1,
                  py: 0.5,
                  fontSize: 12,
                  fontWeight: active ? 800 : 600,
                  color: active ? '#2563EB' : '#64748B',
                  borderBottom: active ? '2px solid #2563EB' : '2px solid transparent',
                  fontFamily: 'inherit',
                }}
              >
                {o.label}
              </Box>
            );
          })}
        </Stack>
      </Stack>
      <Box
        dir="ltr"
        sx={{
          position: 'relative',
          width: '100%',
          flex: 1,
          minHeight: { xs: 292, md: 360 },
          bgcolor: '#EAF3FB',
          overflow: 'hidden',
          touchAction: 'none',
          '& svg': { display: 'block', mx: 'auto', maxWidth: '100%', height: '100%' },
        }}
      >
        <ComposableMap
          projection="geoMercator"
          projectionConfig={{ center: [53.5, 32.6], scale: 1650 }}
          width={960}
          height={540}
          style={{ background: 'transparent' }}
        >
          <ZoomableGroup
            zoom={position.zoom}
            center={position.coordinates}
            minZoom={1}
            maxZoom={8}
            onMoveEnd={(next) => {
              if (!next?.coordinates || typeof next.zoom !== 'number') return;
              setPosition({ coordinates: next.coordinates, zoom: next.zoom });
            }}
          >
            <Geographies geography={IRAN_PROVINCES_GEOGRAPHY}>
              {({
                geographies,
                projection,
              }: {
                geographies: Array<{ rsmKey: string; properties: { NAME_1?: string } }>;
                projection: (pt: [number, number]) => [number, number] | null;
              }) => {
                const painted = [...geographies].sort((a, b) => {
                  const nameA = provinceFaFromGadmName(String((a.properties as { NAME_1?: string }).NAME_1 ?? ''));
                  const nameB = provinceFaFromGadmName(String((b.properties as { NAME_1?: string }).NAME_1 ?? ''));
                  const selA = isProvinceSelected(nameA, selectedPath) ? 1 : 0;
                  const selB = isProvinceSelected(nameB, selectedPath) ? 1 : 0;
                  if (selA !== selB) return selA - selB;
                  const hovA = hoverName && canonicalGeoName(hoverName) === canonicalGeoName(nameA) ? 1 : 0;
                  const hovB = hoverName && canonicalGeoName(hoverName) === canonicalGeoName(nameB) ? 1 : 0;
                  return hovA - hovB;
                });
                const selectedGeo = painted.find((geo) => {
                  const nameFa = provinceFaFromGadmName(String((geo.properties as { NAME_1?: string }).NAME_1 ?? ''));
                  return isProvinceSelected(nameFa, selectedPath);
                });
                const hasSelection = Boolean(selectedPath && selectedGeo);

                return (
                  <>
                    {painted.map((geo) => {
                      const gadm = String((geo.properties as { NAME_1?: string }).NAME_1 ?? '');
                      const nameFa = provinceFaFromGadmName(gadm);
                      const row = resolveProvinceRow(nameFa, rows);
                      const dataRow = matchTerritory(nameFa, rows);
                      const value = metricValue(dataRow, metric);
                      const bucket = bucketFor(value, max);
                      const macro = iranMacroBaseFillForGadm(gadm);
                      const heat = HEAT[bucket];
                      const baseFill = bucket === 0 ? `color-mix(in srgb, ${macro} 28%, ${heat})` : heat;
                      const selected = isProvinceSelected(nameFa, selectedPath);
                      const dimmed = hasSelection && !selected;
                      const fill = dimmed ? `color-mix(in srgb, ${baseFill} 45%, #EAF3FB)` : baseFill;
                      const hovered = !!hoverName && canonicalGeoName(hoverName) === canonicalGeoName(nameFa);
                      const selectStroke = {
                        stroke: SELECT_STROKE,
                        strokeWidth: selected ? 2.6 : 2,
                      };
                      const idleStroke = {
                        stroke: selected ? SELECT_STROKE : LAND_STROKE,
                        strokeWidth: selected ? 2.4 : 0.9,
                      };
                      return (
                        <Geography
                          key={geo.rsmKey}
                          geography={geo}
                          onMouseEnter={() => setHoverName(nameFa)}
                          onMouseLeave={() => setHoverName(null)}
                          onClick={() => onSelect(row)}
                          style={{
                            default: {
                              fill,
                              ...idleStroke,
                              outline: 'none',
                              cursor: 'pointer',
                            },
                            hover: {
                              fill: baseFill,
                              ...selectStroke,
                              outline: 'none',
                              cursor: 'pointer',
                            },
                            // pressed نباید شبیه سلکت بماند — فقط استان selected هایلایت شود
                            pressed: {
                              fill: selected ? baseFill : fill,
                              ...idleStroke,
                              outline: 'none',
                              cursor: 'pointer',
                            },
                          }}
                          tabIndex={0}
                          aria-label={nameFa}
                          aria-pressed={selected || undefined}
                          data-hovered={hovered || undefined}
                        />
                      );
                    })}
                    {/* Outline جدا تا بوردر انتخاب زیر استان همسایه نرود */}
                    {selectedGeo ? (
                      <Geography
                        key={`sel-outline-${selectedGeo.rsmKey}`}
                        geography={selectedGeo}
                        style={{
                          default: {
                            fill: 'transparent',
                            stroke: SELECT_STROKE,
                            strokeWidth: 2.8,
                            outline: 'none',
                            pointerEvents: 'none',
                          },
                          hover: {
                            fill: 'transparent',
                            stroke: SELECT_STROKE,
                            strokeWidth: 2.8,
                            outline: 'none',
                            pointerEvents: 'none',
                          },
                          pressed: {
                            fill: 'transparent',
                            stroke: SELECT_STROKE,
                            strokeWidth: 2.8,
                            outline: 'none',
                            pointerEvents: 'none',
                          },
                        }}
                      />
                    ) : null}
                    <g style={{ pointerEvents: 'none' }}>
                      {geographies.map((geo) => {
                        const gadm = String((geo.properties as { NAME_1?: string }).NAME_1 ?? '');
                        const nameFa = provinceFaFromGadmName(gadm);
                        let pt: [number, number];
                        try {
                          pt = projection(geoCentroid(geo as never)) as [number, number];
                        } catch {
                          return null;
                        }
                        if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
                        return (
                          <text
                            key={`lbl-${geo.rsmKey}`}
                            x={pt[0]}
                            y={pt[1]}
                            textAnchor="middle"
                            dominantBaseline="central"
                            style={{
                              fontFamily: '"Vazirmatn", "IRANSans", Tahoma, sans-serif',
                              fontSize: nameFa.length > 8 ? 8.5 : 10,
                              fontWeight: 800,
                              fill: '#1E293B',
                              stroke: '#ffffff',
                              strokeWidth: 2.2,
                              paintOrder: 'stroke fill',
                            }}
                          >
                            {nameFa}
                          </text>
                        );
                      })}
                    </g>
                  </>
                );
              }}
            </Geographies>
          </ZoomableGroup>
        </ComposableMap>

        {hoverName ? (
          <Paper
            elevation={0}
            sx={{
              position: 'absolute',
              top: 16,
              left: 16,
              p: 1.25,
              minWidth: 168,
              bgcolor: '#1E293B',
              color: '#fff',
              borderRadius: 2,
            }}
          >
            <Typography variant="subtitle2" fontWeight={800}>
              {hoverName}
            </Typography>
            {hoverRow ? (
              <Stack gap={0.2} sx={{ mt: 0.5, fontFamily: OVERVIEW_NUMERIC_FONT, fontFeatureSettings: '"tnum"' }}>
                <Typography variant="caption">دانش‌آموزان: {hoverRow.students.toLocaleString('fa-IR')}</Typography>
                <Typography variant="caption">کلاس‌های ایجادشده: {hoverRow.classes.toLocaleString('fa-IR')}</Typography>
                <Typography variant="caption">تعیین محل‌شده: {hoverRow.placed.toLocaleString('fa-IR')}</Typography>
              </Stack>
            ) : (
              <Typography variant="caption">داده‌ای برای این استان نیست.</Typography>
            )}
          </Paper>
        ) : null}

        <Stack
          sx={{
            position: 'absolute',
            left: 12,
            bottom: 12,
            bgcolor: 'rgba(255,255,255,0.92)',
            borderRadius: 1.5,
            p: 1,
            gap: 0.5,
          }}
        >
          {legend.map((item) => (
            <Stack key={item.label} direction="row" alignItems="center" gap={0.75}>
              <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: item.color }} />
              <Typography variant="caption" sx={{ color: '#475569', fontSize: 10, lineHeight: 1.2 }}>
                {item.label}
              </Typography>
            </Stack>
          ))}
        </Stack>

        <Stack sx={{ position: 'absolute', right: 12, bottom: 12, zIndex: 2 }} gap={0.75}>
          <IconButton
            size="small"
            aria-label="زوم این"
            onClick={(e) => {
              e.stopPropagation();
              setPosition((pos) => ({ ...pos, zoom: Math.min(8, pos.zoom * 1.6) }));
            }}
            disabled={position.zoom >= 8}
            sx={{ bgcolor: '#fff', boxShadow: 1, width: 36, height: 36, '&:hover': { bgcolor: '#fff' } }}
          >
            <AddIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label="زوم اوت"
            onClick={(e) => {
              e.stopPropagation();
              setPosition((pos) => ({ ...pos, zoom: Math.max(1, pos.zoom / 1.6) }));
            }}
            disabled={position.zoom <= 1}
            sx={{ bgcolor: '#fff', boxShadow: 1, width: 36, height: 36, '&:hover': { bgcolor: '#fff' } }}
          >
            <RemoveIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Box>
    </Paper>
  );
}
