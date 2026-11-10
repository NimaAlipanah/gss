import { Navigate } from "react-router-dom";

export default function LegacyNewInquiryRedirect() {
  return <Navigate to="/portal/new" replace />;
}
