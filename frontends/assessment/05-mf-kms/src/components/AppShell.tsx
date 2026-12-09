import { useMemo, useState, type ElementType } from "react";
import {
  AppBar, Avatar, Box, Breadcrumbs, Chip, Drawer, IconButton, InputAdornment, Link, List, ListItemButton,
  ListItemIcon, ListItemText, ListSubheader, TextField, Toolbar, Typography, useMediaQuery,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import { useAuth, UserMenu } from "@integrated-systems/shared-ui";
import { env, loginHref } from "../env";
import { roleLabelFa } from "../config/roleLabels";
import {
  BG_CANVAS, BG_SURFACE, BORDER_HAIRLINE, BRAND_PRIMARY, BRAND_SOFT,
  TEXT_MUTED, TEXT_PRIMARY, TEXT_SECONDARY,
} from "../theme/kmsColors";

type NavGroup = "ops" | "content" | "admin";

type NavItem = {
  to: string;
  label: string;
  section: string;
  group: NavGroup;
  icon: ElementType;
};

const NAV: NavItem[] = [
  { to: "/", label: "داشبورد", section: "kms.reports", group: "ops", icon: DashboardOutlinedIcon },
  { to: "/author", label: "کارتابل من / ثبت دانش", section: "kms.author.kartabl", group: "ops", icon: EditNoteOutlinedIcon },
  { to: "/expert", label: "کارتابل خبره", section: "kms.expert.inbox", group: "ops", icon: GavelOutlinedIcon },
  { to: "/branches", label: "درخت دانش", section: "kms.branch.inbox", group: "ops", icon: AccountTreeOutlinedIcon },
  { to: "/lifecycle", label: "چرخه عمر و آرشیو", section: "kms.manager.lifecycle", group: "ops", icon: UpdateOutlinedIcon },
  { to: "/search", label: "دانش‌ها / جستجو", section: "kms.public.search", group: "content", icon: SearchOutlinedIcon },
  { to: "/reports", label: "گزارش‌ها", section: "kms.reports", group: "content", icon: AssessmentOutlinedIcon },
  { to: "/training", label: "اسناد آموزشی", section: "kms.training", group: "content", icon: MenuBookOutlinedIcon },
  { to: "/users", label: "مدیریت کاربران و دسترسی‌ها", section: "kms.users", group: "admin", icon: PeopleOutlinedIcon },
  { to: "/settings", label: "تنظیمات", section: "kms.settings", group: "admin", icon: SettingsOutlinedIcon },
  { to: "/profile", label: "پروفایل / تنظیمات شخصی", section: "kms.author.kartabl", group: "admin", icon: PersonOutlinedIcon },
];

const GROUP_LABEL: Record<NavGroup, string> = {
  ops: "عملیات",
  content: "محتوا و گزارش",
  admin: "سامانه",
};

const GROUP_ORDER: NavGroup[] = ["ops", "content", "admin"];

const DRAWER_W = 260;

const selectedNavSx = {
  bgcolor: BRAND_SOFT,
  borderRadius: 999,
  color: BRAND_PRIMARY,
  mx: 1,
  "& .MuiListItemIcon-root": { color: BRAND_PRIMARY },
  "& .MuiListItemText-primary": { fontWeight: 600, color: BRAND_PRIMARY },
  "&.Mui-selected:hover": { bgcolor: BRAND_SOFT },
};

function pageLabel(pathname: string): string {
  return NAV.find((n) => n.to === pathname)?.label || pathname;
}

function contentMaxWidth(pathname: string): number {
  if (pathname === "/" || pathname.startsWith("/reports") || pathname.startsWith("/users")) return 1400;
  return 1040;
}

function initials(name?: string | null): string {
  const s = (name || "").trim();
  if (!s) return "؟";
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("md"));
  const loc = useLocation();
  const navigate = useNavigate();
  const { hasSectionKeyAccess, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerQ, setHeaderQ] = useState("");

  const items = useMemo(
    () => NAV.filter((n) => hasSectionKeyAccess(n.section)),
    [hasSectionKeyAccess],
  );

  const grouped = useMemo(() => {
    return GROUP_ORDER.map((g) => ({
      group: g,
      label: GROUP_LABEL[g],
      items: items.filter((i) => i.group === g),
    })).filter((g) => g.items.length > 0);
  }, [items]);

  const maxW = contentMaxWidth(loc.pathname);
  const showCrumb = loc.pathname !== "/";
  const effectiveRole = user?.activeRole || (user?.roles?.length === 1 ? user.roles[0] : null);
  const roleFa = roleLabelFa(effectiveRole);
  const displayName = user?.displayName || user?.username || "";

  const drawer = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Toolbar sx={{ display: { md: "none" } }}>
        <Typography fontWeight={700} sx={{ color: TEXT_PRIMARY }}>مدیریت دانش</Typography>
      </Toolbar>
      <Box sx={{ flex: 1, overflow: "auto", py: 1 }}>
        {grouped.map((g) => (
          <List
            key={g.group}
            dense
            subheader={
              <ListSubheader
                component="div"
                sx={{
                  bgcolor: BG_SURFACE,
                  lineHeight: "36px",
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  color: TEXT_SECONDARY,
                }}
              >
                {g.label}
              </ListSubheader>
            }
          >
            {g.items.map((n) => {
              const selected = loc.pathname === n.to;
              const Icon = n.icon;
              return (
                <ListItemButton
                  key={n.to}
                  component={RouterLink}
                  to={n.to}
                  selected={selected}
                  onClick={() => setMobileOpen(false)}
                  sx={{
                    borderRadius: 999,
                    mx: 1,
                    py: 1,
                    "&.Mui-selected": selectedNavSx,
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40, color: TEXT_SECONDARY }}>
                    <Icon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={n.label}
                    primaryTypographyProps={{ variant: "body2", fontWeight: 500 }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        ))}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", bgcolor: BG_CANVAS }} dir="rtl">
      <AppBar
        position="sticky"
        elevation={0}
        color="inherit"
        sx={{
          bgcolor: BG_SURFACE,
          color: TEXT_PRIMARY,
          borderBottom: `1px solid ${BORDER_HAIRLINE}`,
        }}
      >
        <Toolbar sx={{ minHeight: "64px !important", gap: 1.5, px: { xs: 1.5, md: 2.5 } }}>
          {mobile && (
            <IconButton edge="start" onClick={() => setMobileOpen(true)} aria-label="منو">
              <MenuIcon />
            </IconButton>
          )}
          <Box sx={{ display: { xs: "none", md: "block" }, minWidth: 160 }}>
            <Typography variant="body2" sx={{ color: TEXT_SECONDARY, fontWeight: 600 }} noWrap>
              سامانه مدیریت دانش
            </Typography>
          </Box>
          <Box sx={{ flexGrow: 1, display: "flex", justifyContent: "center", px: { xs: 0, md: 2 } }}>
            <TextField
              size="small"
              placeholder="جستجو..."
              value={headerQ}
              onChange={(e) => setHeaderQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hasSectionKeyAccess("kms.public.search")) {
                  navigate(`/search?q=${encodeURIComponent(headerQ.trim())}`);
                }
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlinedIcon sx={{ color: TEXT_MUTED, fontSize: 20 }} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <Typography variant="caption" sx={{ color: TEXT_MUTED, display: { xs: "none", sm: "block" } }}>
                      ⌘K
                    </Typography>
                  </InputAdornment>
                ),
              }}
              sx={{
                width: "100%",
                maxWidth: 440,
                "& .MuiOutlinedInput-root": {
                  borderRadius: 999,
                  bgcolor: BG_CANVAS,
                  "& fieldset": { borderColor: BORDER_HAIRLINE },
                },
              }}
            />
          </Box>
          <IconButton aria-label="اعلان‌ها" sx={{ color: TEXT_SECONDARY }}>
            <NotificationsNoneOutlinedIcon />
          </IconButton>
          {roleFa && roleFa !== "—" ? (
            <Chip
              size="small"
              avatar={<Avatar sx={{ width: 24, height: 24, fontSize: 11, bgcolor: BRAND_SOFT, color: BRAND_PRIMARY }}>{initials(displayName)}</Avatar>}
              label={roleFa}
              variant="outlined"
              sx={{
                display: { xs: "none", sm: "inline-flex" },
                borderColor: BORDER_HAIRLINE,
                color: TEXT_PRIMARY,
                fontWeight: 600,
                bgcolor: BG_SURFACE,
                maxWidth: 180,
              }}
            />
          ) : null}
          <UserMenu apiBase={env.API_SSO} loginRedirectUrl={loginHref()} />
        </Toolbar>
      </AppBar>

      <Box sx={{ display: "flex", flex: 1 }}>
        <Drawer
          variant={mobile ? "temporary" : "permanent"}
          anchor="right"
          open={mobile ? mobileOpen : true}
          onClose={() => setMobileOpen(false)}
          sx={{
            width: DRAWER_W,
            flexShrink: 0,
            [`& .MuiDrawer-paper`]: {
              width: DRAWER_W,
              boxSizing: "border-box",
              position: mobile ? "fixed" : "relative",
              borderLeft: `1px solid ${BORDER_HAIRLINE}`,
              bgcolor: BG_SURFACE,
            },
          }}
        >
          {drawer}
        </Drawer>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 }, minWidth: 0, bgcolor: BG_CANVAS }}>
          <Box sx={{ maxWidth: maxW, mx: "auto", width: "100%" }}>
            {showCrumb && (
              <Breadcrumbs sx={{ mb: 2 }} aria-label="breadcrumb">
                <Link component={RouterLink} to="/" underline="hover" color="inherit" variant="body2">
                  خانه
                </Link>
                <Typography variant="body2" sx={{ color: TEXT_PRIMARY }}>
                  {pageLabel(loc.pathname)}
                </Typography>
              </Breadcrumbs>
            )}
            {children}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
