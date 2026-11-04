import { HqProcessRichAnalyticsReport } from './HqProcessRichAnalyticsReport';
import { CLASSIFICATION_ANALYTICS_CONFIG } from './hqProcessAnalyticsReportConfig';

export function HqClassificationAnalyticsReportPage() {
  return <HqProcessRichAnalyticsReport config={CLASSIFICATION_ANALYTICS_CONFIG} />;
}
