import { Box, Chip, Stack, Tab, Tabs, TextField, InputAdornment } from "@mui/material";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import { Button } from "@integrated-systems/shared-ui";
import {
  BG_SUBTLE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT, TEXT_MUTED, TEXT_PRIMARY,
} from "../theme/kmsColors";

export type FilterTab = { key: string; label: string; count?: number };

export function KartablFilterBar({
  tabs,
  status,
  onStatusChange,
  search,
  onSearchChange,
  onClear,
  mode = "tabs",
  searchPlaceholder = "جستجو در پرونده‌ها...",
  embedded = false,
}: {
  tabs: FilterTab[];
  status: string;
  onStatusChange: (key: string) => void;
  search: string;
  onSearchChange: (q: string) => void;
  onClear: () => void;
  mode?: "tabs" | "chips";
  searchPlaceholder?: string;
  /** When true, no outer card — used inside a parent Paper. */
  embedded?: boolean;
}) {
  const dirty = status !== (tabs[0]?.key ?? "ALL") || Boolean(search.trim());

  const inner = (
    <Stack spacing={1.5}>
      {mode === "tabs" ? (
        <Tabs
          value={status}
          onChange={(_, v) => onStatusChange(String(v))}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 40,
            borderBottom: `1px solid ${BORDER_HAIRLINE}`,
            "& .MuiTab-root": { minHeight: 40, textTransform: "none", fontWeight: 500 },
            "& .Mui-selected": { fontWeight: 700, color: BRAND_PRIMARY },
            "& .MuiTabs-indicator": { bgcolor: BRAND_PRIMARY, height: 2 },
          }}
        >
          {tabs.map((t) => (
            <Tab
              key={t.key}
              value={t.key}
              label={
                typeof t.count === "number"
                  ? `${t.label} (${String(t.count).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])})`
                  : t.label
              }
            />
          ))}
        </Tabs>
      ) : (
        <Stack direction="row" flexWrap="wrap" gap={1} useFlexGap>
          {tabs.map((t) => (
            <Chip
              key={t.key}
              label={typeof t.count === "number" ? `${t.label} (${t.count})` : t.label}
              clickable
              onClick={() => onStatusChange(t.key)}
              sx={
                status === t.key
                  ? { fontWeight: 700, bgcolor: BRAND_SOFT, color: BRAND_PRIMARY, border: `1px solid ${BRAND_SOFT}` }
                  : { bgcolor: BG_SUBTLE, color: TEXT_PRIMARY, border: `1px solid ${BORDER_HAIRLINE}` }
              }
            />
          ))}
        </Stack>
      )}
      <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
        <TextField
          size="small"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
              </InputAdornment>
            ),
          }}
          sx={{
            flex: 1,
            minWidth: 180,
            "& .MuiOutlinedInput-root": {
              bgcolor: BG_SUBTLE,
              borderRadius: 1.5,
              "& fieldset": { borderColor: BORDER_HAIRLINE },
            },
          }}
        />
        {dirty && (
          <Button variant="secondary" size="small" onClick={onClear}>
            پاک‌کردن فیلترها
          </Button>
        )}
      </Box>
    </Stack>
  );

  if (embedded) return inner;

  return (
    <Box
      sx={{
        p: 1.5,
        mb: 0,
        borderBottom: `1px solid ${BORDER_HAIRLINE}`,
      }}
    >
      {inner}
    </Box>
  );
}
