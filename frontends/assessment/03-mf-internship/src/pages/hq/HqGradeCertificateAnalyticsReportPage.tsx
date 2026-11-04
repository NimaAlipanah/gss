import { HqProcessRichAnalyticsReport } from './HqProcessRichAnalyticsReport';
import { GRADE_CERTIFICATE_ANALYTICS_CONFIG } from './hqProcessAnalyticsReportConfig';

export function HqGradeCertificateAnalyticsReportPage() {
  return <HqProcessRichAnalyticsReport config={GRADE_CERTIFICATE_ANALYTICS_CONFIG} />;
}
