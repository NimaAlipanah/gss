import type { ReactNode } from "react";
import { Alert, Box, Typography } from "@mui/material";
import { useAuth } from "@integrated-systems/shared-ui";

/** If section_key is not in visible-sections, show access denied instead of the page. */
export function RouteSectionGuard({
  section,
  children,
}: {
  section: string;
  children: ReactNode;
}) {
  const { hasSectionKeyAccess } = useAuth();

  if (!hasSectionKeyAccess(section)) {
    return (
      <Box py={4}>
        <Alert severity="warning">
          <Typography variant="body1">
            شما با نقش فعلی به این بخش دسترسی ندارید
          </Typography>
        </Alert>
      </Box>
    );
  }

  return <>{children}</>;
}
