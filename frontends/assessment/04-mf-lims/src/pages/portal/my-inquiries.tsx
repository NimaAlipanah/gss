import { Navigate } from "react-router-dom";

export default function LegacyMyInquiriesRedirect() {
  return <Navigate to="/portal/dashboard" replace />;
}
