import { Navigate } from "react-router-dom";

export default function LegacySettingsRedirect() {
  return <Navigate to="/admin/system/settings" replace />;
}
