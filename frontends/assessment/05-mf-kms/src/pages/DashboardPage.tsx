import { Box, Stack, Typography } from "@mui/material";
import { Button, useAuth } from "@integrated-systems/shared-ui";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import UndoOutlinedIcon from "@mui/icons-material/UndoOutlined";
import { useApi } from "../hooks/useApi";
import { API } from "../config/apiEndpoints";
import { LoadingSpinner, EmptyBlock, ErrorBlock } from "../shared-ui/StateViews";
import { SoftWelcomeStrip, StatTile } from "../components/StatTile";
import { roleLabelFa } from "../config/roleLabels";
import {
  BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT, SHADOW_CARD, TEXT_PRIMARY,
} from "../theme/kmsColors";

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, hasSectionKeyAccess } = useAuth();
  const { data, loading, error, reload } = useApi<{ total: number; byStatus: Record<string, number> }>(API.reports("rep-01"));

  const name = user?.displayName || user?.username || "کاربر";
  const roleFa = roleLabelFa(user?.activeRole);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorBlock message={error} onRetry={reload} />;

  const total = data?.total ?? 0;
  const by = data?.byStatus || {};
  const canAuthor = hasSectionKeyAccess("kms.author.kartabl");

  const shortcuts: { to: string; label: string; variant: "primary" | "secondary" }[] = [];
  if (canAuthor) shortcuts.push({ to: "/author", label: "ایجاد دانش جدید", variant: "primary" });
  if (hasSectionKeyAccess("kms.public.search")) shortcuts.push({ to: "/search", label: "جستجوی پیشرفته", variant: "secondary" });
  if (hasSectionKeyAccess("kms.expert.inbox")) shortcuts.push({ to: "/expert", label: "کارتابل داوری", variant: "secondary" });

  return (
    <>
      <SoftWelcomeStrip>
        <Typography variant="h5" fontWeight={700} sx={{ color: "#fff", mb: 0.5 }}>
          👋 خوش آمدید، {name}
        </Typography>
        <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.85)", mb: 2 }}>
          نقش فعال: {roleFa} — نمای کلی شاخص‌های دانش و میان‌برهای نقش شما
        </Typography>
        {shortcuts.length > 0 && (
          <Stack direction="row" flexWrap="wrap" gap={1} useFlexGap>
            {shortcuts.slice(0, 3).map((s) => (
              <Button
                key={s.to}
                component={RouterLink}
                to={s.to}
                variant={s.variant}
                size="small"
                sx={
                  s.variant === "secondary"
                    ? {
                        color: "#fff",
                        borderColor: "rgba(255,255,255,0.55)",
                        bgcolor: "transparent",
                        "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.1)" },
                      }
                    : {
                        bgcolor: "#fff",
                        color: BRAND_PRIMARY,
                        "&:hover": { bgcolor: BRAND_SOFT },
                      }
                }
              >
                {s.label}
              </Button>
            ))}
          </Stack>
        )}
      </SoftWelcomeStrip>

      <Box
        display="grid"
        gap={2}
        mb={3}
        gridTemplateColumns={{ xs: "1fr", sm: "1fr 1fr", md: "repeat(4, minmax(0, 1fr))" }}
      >
        <StatTile label="کل اسناد دانش" value={total} accent="primary" icon={DescriptionOutlinedIcon} to="/reports" />
        <StatTile label="اسناد تأییدشده" value={by.PUBLISHED ?? 0} accent="success" icon={CheckCircleOutlineIcon} to="/reports" />
        <StatTile
          label="در صف داوری"
          value={by.UNDER_REVIEW ?? 0}
          accent="info"
          icon={GavelOutlinedIcon}
          to={hasSectionKeyAccess("kms.expert.inbox") ? "/expert" : "/reports"}
        />
        <StatTile
          label="بازگردانده‌شده"
          value={by.RETURNED ?? 0}
          accent="warning"
          icon={UndoOutlinedIcon}
          to={canAuthor ? "/author" : "/reports"}
        />
      </Box>

      {total === 0 && (
        <EmptyBlock
          message="هنوز هیچ دانشی ثبت نشده است"
          helper="اولین سند دانش را ثبت کنید تا شاخص‌ها و کارتابل‌ها فعال شوند."
          actionLabel={canAuthor ? "ایجاد اولین سند دانش" : undefined}
          onAction={canAuthor ? () => navigate("/author") : undefined}
        />
      )}

      {hasSectionKeyAccess("kms.expert.inbox") && (by.UNDER_REVIEW ?? 0) + (by.RE_REVIEW ?? 0) > 0 && (
        <Box
          mt={3}
          sx={{
            bgcolor: BG_SURFACE,
            borderRadius: 2,
            p: 2.5,
            border: `1px solid ${BORDER_HAIRLINE}`,
            boxShadow: SHADOW_CARD,
          }}
        >
          <Typography fontWeight={700} mb={1} sx={{ color: TEXT_PRIMARY }}>نیاز به اقدام</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            پرونده‌هایی در صف داوری دارید.
          </Typography>
          <Button component={RouterLink} to="/expert" variant="primary" size="small">
            ورود به کارتابل داوری
          </Button>
        </Box>
      )}
    </>
  );
}
