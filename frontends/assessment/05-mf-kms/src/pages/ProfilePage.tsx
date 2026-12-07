import {
  Avatar, Box, Chip, MenuItem, Paper, Stack, TextField, Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { useAuth } from "@integrated-systems/shared-ui";
import { PageHeader } from "../components/PageHeader";
import { RequireComponentAccess } from "../adapters/RequireComponentAccess";
import { access } from "../config/iamPageComponents";
import { roleLabelFa } from "../config/roleLabels";
import {
  BG_SUBTLE, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT,
  SHADOW_CARD, TEXT_MUTED, TEXT_PRIMARY, TEXT_SECONDARY, WARNING,
} from "../theme/kmsColors";

type Prefs = {
  theme: "light" | "dark";
  fontSize: "sm" | "md" | "lg";
  density: "comfortable" | "compact";
  calendar: "jalali" | "gregorian";
};

const KEY = "kms.l4.prefs";

const defaults: Prefs = {
  theme: "light",
  fontSize: "md",
  density: "comfortable",
  calendar: "jalali",
};

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return defaults;
}

function applyPrefs(p: Prefs) {
  document.documentElement.dataset.kmsTheme = p.theme;
  document.documentElement.dataset.kmsFont = p.fontSize;
  document.documentElement.dataset.kmsDensity = p.density;
  document.documentElement.dataset.kmsCalendar = p.calendar;
  const size = p.fontSize === "sm" ? "14px" : p.fontSize === "lg" ? "18px" : "16px";
  document.documentElement.style.fontSize = size;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <Box>
      <Typography variant="body2" fontWeight={600} sx={{ color: TEXT_PRIMARY, mb: 1 }}>
        {label}
      </Typography>
      <Box
        sx={{
          display: "inline-flex",
          bgcolor: BG_SUBTLE,
          borderRadius: 999,
          p: 0.5,
          gap: 0.25,
        }}
      >
        {options.map((o) => {
          const active = value === o.value;
          return (
            <Chip
              key={o.value}
              label={o.label}
              clickable
              size="small"
              onClick={() => onChange(o.value)}
              sx={
                active
                  ? {
                      fontWeight: 700,
                      bgcolor: BRAND_PRIMARY,
                      color: "#fff",
                      "&:hover": { bgcolor: BRAND_PRIMARY },
                    }
                  : { bgcolor: "transparent", color: TEXT_SECONDARY, fontWeight: 500 }
              }
            />
          );
        })}
      </Box>
    </Box>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(load);
  const [ready, setReady] = useState(false);
  const [banner, setBanner] = useState(true);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(KEY, JSON.stringify(prefs));
    applyPrefs(prefs);
  }, [prefs, ready]);

  if (!ready) return null;

  const organ = (user?.orgPath || []).join(" / ") || "—";
  const name = user?.displayName || user?.username || "—";
  const roleFa = roleLabelFa(user?.activeRole);

  return (
    <>
      <PageHeader title="پروفایل و تنظیمات شخصی" subtitle="هویت نشست و ترجیحات نمایش" roleAware={false} />

      {banner && (
        <Box
          sx={{
            mb: 2.5,
            px: 2,
            py: 1.25,
            borderRadius: 2,
            bgcolor: WARNING.bg,
            border: `1px solid ${WARNING.border}`,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
          }}
        >
          <Typography variant="body2" sx={{ color: WARNING.text, flex: 1 }}>
            اطلاعات پروفایل را به‌روز نگه دارید تا نقش و سازمان شما در کارتابل‌ها درست نمایش داده شود.
          </Typography>
          <Chip
            size="small"
            label="بستن"
            clickable
            onClick={() => setBanner(false)}
            sx={{ bgcolor: BG_SURFACE, border: `1px solid ${BORDER_HAIRLINE}` }}
          />
        </Box>
      )}

      <Box
        display="grid"
        gap={2.5}
        gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr" }}
        alignItems="start"
      >
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: 2,
            border: `1px solid ${BORDER_HAIRLINE}`,
            bgcolor: BG_SURFACE,
            boxShadow: SHADOW_CARD,
          }}
        >
          <Typography fontWeight={700} mb={2} sx={{ color: TEXT_PRIMARY }}>
            کارت هویت
          </Typography>
          <Stack alignItems="center" spacing={1} mb={2.5}>
            <Avatar
              sx={{
                width: 88,
                height: 88,
                bgcolor: BRAND_SOFT,
                color: BRAND_PRIMARY,
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              {name.slice(0, 1)}
            </Avatar>
            <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY }}>{name}</Typography>
            <Chip size="small" label={roleFa} sx={{ bgcolor: BRAND_SOFT, color: BRAND_PRIMARY, fontWeight: 600 }} />
            <Typography variant="body2" sx={{ color: TEXT_SECONDARY, textAlign: "center" }}>
              {organ}
            </Typography>
          </Stack>
          <Box sx={{ borderTop: `1px solid ${BORDER_HAIRLINE}`, pt: 2 }}>
            <Box display="grid" gridTemplateColumns="1fr 1fr" gap={2}>
              <Box>
                <Typography variant="caption" sx={{ color: TEXT_MUTED }}>نام کاربری</Typography>
                <Typography fontWeight={600} sx={{ color: TEXT_PRIMARY }}>{user?.username || name}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: TEXT_MUTED }}>نقش فعال</Typography>
                <Typography fontWeight={600} sx={{ color: TEXT_PRIMARY }}>{roleFa}</Typography>
              </Box>
            </Box>
          </Box>
          <Typography variant="caption" sx={{ color: TEXT_MUTED }} display="block" mt={2}>
            برای خروج یا سوییچ نقش از منوی کاربر در نوار بالا استفاده کنید.
          </Typography>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 2,
            border: `1px solid ${BORDER_HAIRLINE}`,
            bgcolor: BG_SURFACE,
            boxShadow: SHADOW_CARD,
          }}
        >
          <Typography fontWeight={700} mb={2.5} sx={{ color: TEXT_PRIMARY }}>
            ترجیحات نمایش
          </Typography>
          <Stack spacing={3}>
            <RequireComponentAccess componentAccess={access("profile", "theme")}>
              <Segmented
                label="تم رنگی"
                value={prefs.theme}
                options={[
                  { value: "light", label: "روشن" },
                  { value: "dark", label: "تیره" },
                ]}
                onChange={(theme) => setPrefs((p) => ({ ...p, theme }))}
              />
            </RequireComponentAccess>

            <RequireComponentAccess componentAccess={access("profile", "density")}>
              <Segmented
                label="فشردگی نمایش"
                value={prefs.density}
                options={[
                  { value: "comfortable", label: "عادی" },
                  { value: "compact", label: "فشرده" },
                ]}
                onChange={(density) => setPrefs((p) => ({ ...p, density }))}
              />
            </RequireComponentAccess>

            <RequireComponentAccess componentAccess={access("profile", "calendar")}>
              <Segmented
                label="تقویم"
                value={prefs.calendar}
                options={[
                  { value: "jalali", label: "شمسی" },
                  { value: "gregorian", label: "میلادی" },
                ]}
                onChange={(calendar) => setPrefs((p) => ({ ...p, calendar }))}
              />
            </RequireComponentAccess>

            <RequireComponentAccess componentAccess={access("profile", "font")}>
              <TextField
                select
                label="اندازه فونت"
                size="small"
                value={prefs.fontSize}
                onChange={(e) => setPrefs((p) => ({ ...p, fontSize: e.target.value as Prefs["fontSize"] }))}
                sx={{ maxWidth: 200 }}
              >
                <MenuItem value="sm">کوچک</MenuItem>
                <MenuItem value="md">متوسط</MenuItem>
                <MenuItem value="lg">بزرگ</MenuItem>
              </TextField>
            </RequireComponentAccess>

            <Typography variant="body2" sx={{ color: TEXT_SECONDARY }}>
              ترجیحات فقط روی همین مرورگر ذخیره می‌شوند و از تنظیمات سازمانی جدا هستند.
            </Typography>
          </Stack>
        </Paper>
      </Box>
    </>
  );
}
