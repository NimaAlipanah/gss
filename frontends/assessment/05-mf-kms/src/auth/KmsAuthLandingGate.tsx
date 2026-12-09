import { useEffect, useState, type ReactNode } from "react";
import { Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import { Button } from "@integrated-systems/shared-ui";
import { env, loginHref } from "../env";
import { apiGet, apiPost } from "../hooks/useApi";
import {
  BG_CANVAS,
  BG_SURFACE,
  BORDER_HAIRLINE,
  BRAND_PRIMARY,
  BRAND_SOFT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../theme/kmsColors";

type VisibleSectionsPayload = {
  ok?: boolean;
  user?: {
    id?: string;
    username?: string;
    displayName?: string;
    roles?: string[];
    activeRole?: string | null;
  } | null;
  sections?: unknown[];
};

type GateStatus = "loading" | "unauthenticated" | "no_role" | "ready";

/**
 * گیت لندینگ KMS پیش از AuthGuard:
 * - بدون سشن معتبر (حتی در بیلد PROD): لندینگ فارسی «ابتدا وارد شوید» با لینک به /login/ محلی.
 * - سشن معتبر بدون نقش KMS: پیام واضح «بدون نقش» به‌همراه دکمه خروج (جلوگیری از حلقهٔ لاگین).
 * - سشن معتبر با نقش KMS: واگذاری به AuthGuard و AppShell.
 */
export function KmsAuthLandingGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<GateStatus>("loading");
  const [userLabel, setUserLabel] = useState<string>("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiGet<VisibleSectionsPayload>(`${env.API_SSO}/me/${env.APP_NAME}/visible-sections`)
      .then((res) => {
        if (cancelled) return;
        const uid = res?.user?.id?.trim();
        if (!uid) {
          setStatus("unauthenticated");
          return;
        }
        const roles = Array.isArray(res.user?.roles) ? res.user.roles : [];
        const sections = Array.isArray(res.sections) ? res.sections : [];
        if (roles.length === 0 || sections.length === 0) {
          setUserLabel(res.user?.displayName || res.user?.username || "");
          setStatus("no_role");
          return;
        }
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("unauthenticated");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return (
      <Box
        dir="rtl"
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: BG_CANVAS,
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (status === "unauthenticated") {
    return (
      <Box
        dir="rtl"
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: BG_CANVAS,
          px: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            maxWidth: 440,
            width: "100%",
            p: 4,
            borderRadius: 3,
            bgcolor: BG_SURFACE,
            border: `1px solid ${BORDER_HAIRLINE}`,
            textAlign: "center",
          }}
        >
          <Stack spacing={2.5} alignItems="center">
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                bgcolor: BRAND_SOFT,
                color: BRAND_PRIMARY,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MenuBookOutlinedIcon fontSize="large" />
            </Box>
            <Typography variant="h6" fontWeight={700} sx={{ color: TEXT_PRIMARY }}>
              سامانه مدیریت دانش
            </Typography>
            <Typography variant="body2" sx={{ color: TEXT_SECONDARY }}>
              برای مشاهده و استفاده از سامانه مدیریت دانش، ابتدا با شماره تلفن همراه و رمز عبور خود وارد شوید.
            </Typography>
            <Button
              variant="primary"
              startIcon={<LoginRoundedIcon />}
              onClick={() => {
                window.location.href = loginHref();
              }}
            >
              ورود به سامانه
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }

  if (status === "no_role") {
    const handleLogout = async () => {
      setLoggingOut(true);
      try {
        await apiPost(`${env.API_SSO}/logout`, {});
      } catch {
        /* redirect regardless */
      } finally {
        window.location.href = loginHref();
      }
    };

    return (
      <Box
        dir="rtl"
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: BG_CANVAS,
          px: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            maxWidth: 460,
            width: "100%",
            p: 4,
            borderRadius: 3,
            bgcolor: BG_SURFACE,
            border: `1px solid ${BORDER_HAIRLINE}`,
            textAlign: "center",
          }}
        >
          <Stack spacing={2.5} alignItems="center">
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                bgcolor: BRAND_SOFT,
                color: TEXT_SECONDARY,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <BlockOutlinedIcon fontSize="large" />
            </Box>
            <Typography variant="h6" fontWeight={700} sx={{ color: TEXT_PRIMARY }}>
              دسترسی به سامانه مدیریت دانش ثبت نشده است
            </Typography>
            <Typography variant="body2" sx={{ color: TEXT_SECONDARY }}>
              {userLabel
                ? `کاربر گرامی (${userLabel})، نقشی در سامانه مدیریت دانش برای حساب شما تعریف نشده است.`
                : "برای حساب کاربری شما نقشی در سامانه مدیریت دانش تعریف نشده است."}
            </Typography>
            <Button
              variant="secondary"
              disabled={loggingOut}
              startIcon={<LogoutRoundedIcon />}
              onClick={() => void handleLogout()}
            >
              خروج و ورود با حساب دیگر
            </Button>
          </Stack>
        </Paper>
      </Box>
    );
  }

  return <>{children}</>;
}
