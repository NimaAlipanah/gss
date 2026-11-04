import { useEffect } from 'react';
import { downloadSurveyResultsWorkbook, type SurveyExcelPayload } from '../utils/surveyResultsExcel';

/** پل خروجی اکسل نظرسنجی برای صفحهٔ legacy مدیر و کارشناس. */
export function SurveyExcelBridge() {
  useEffect(() => {
    const w = window as unknown as {
      __INTERNSHIP__?: { downloadSurveyResultsExcel?: (payload: SurveyExcelPayload) => Promise<void> };
    };
    w.__INTERNSHIP__ = w.__INTERNSHIP__ || {};
    w.__INTERNSHIP__.downloadSurveyResultsExcel = (payload) => downloadSurveyResultsWorkbook(payload);
  }, []);
  return null;
}
