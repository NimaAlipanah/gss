import { HqProcessRichAnalyticsReport } from './HqProcessRichAnalyticsReport';
import { STAFF_ASSIGNMENT_ANALYTICS_CONFIG } from './hqProcessAnalyticsReportConfig';

export function HqStaffAssignmentAnalyticsReportPage() {
  return <HqProcessRichAnalyticsReport config={STAFF_ASSIGNMENT_ANALYTICS_CONFIG} />;
}
