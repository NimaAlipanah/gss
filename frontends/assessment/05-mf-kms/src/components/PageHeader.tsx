import { Box, Typography } from "@mui/material";
import { useOptionalAuth } from "@integrated-systems/shared-ui";
import { roleLabelFa } from "../config/roleLabels";
import { TEXT_PRIMARY, TEXT_SECONDARY, BRAND_PRIMARY } from "../theme/kmsColors";

export function PageHeader({
  title,
  subtitle,
  roleAware = true,
}: {
  title: string;
  subtitle?: string;
  /** When true (default), show active-role line under subtitle. */
  roleAware?: boolean;
}) {
  const auth = useOptionalAuth();
  const roleFa = roleAware ? roleLabelFa(auth?.user?.activeRole) : null;

  return (
    <Box mb={3}>
      <Typography variant="h5" fontWeight={700} component="h1" sx={{ color: TEXT_PRIMARY }}>
        {title}
      </Typography>
      {subtitle ? (
        <Typography variant="body2" sx={{ color: TEXT_SECONDARY }} display="block" mt={0.5}>
          {subtitle}
        </Typography>
      ) : null}
      {roleFa && roleFa !== "—" ? (
        <Typography
          variant="caption"
          display="block"
          mt={0.75}
          sx={{ color: BRAND_PRIMARY, fontWeight: 600 }}
        >
          نقش فعال: {roleFa}
        </Typography>
      ) : null}
    </Box>
  );
}
