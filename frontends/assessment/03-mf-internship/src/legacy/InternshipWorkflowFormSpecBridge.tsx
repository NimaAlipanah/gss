import { useEffect } from 'react';
import { getFormSpec } from '../api/flowRuntime';
import {
  LOCATION_REGISTRATION_FORM_KEY,
  LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT,
  createWorkflowFormSpecApi,
  parseWorkflowFormSpec,
  type WorkflowFormSpecApi,
} from './workflowFormSpecRuntime';

declare global {
  interface Window {
    __INTERNSHIP__?: {
      locationRegistrationFormSpecApi?: WorkflowFormSpecApi | null;
      locationRegistrationFormSpecError?: string | null;
    };
  }
}

function publishLocationRegistration(api: WorkflowFormSpecApi | null, error: string | null) {
  const w = window as Window;
  w.__INTERNSHIP__ = w.__INTERNSHIP__ || {};
  w.__INTERNSHIP__.locationRegistrationFormSpecApi = api;
  w.__INTERNSHIP__.locationRegistrationFormSpecError = error;
  window.dispatchEvent(
    new CustomEvent(LOCATION_REGISTRATION_FORM_SPEC_READY_EVENT, { detail: { ready: !!api, error } }),
  );
}

export function InternshipLocationRegistrationFormSpecBridge() {
  useEffect(() => {
    let cancelled = false;
    void getFormSpec(LOCATION_REGISTRATION_FORM_KEY, undefined, { latestAnyVersion: true })
      .then((doc) => {
        if (cancelled) return;
        publishLocationRegistration(createWorkflowFormSpecApi(parseWorkflowFormSpec(doc)), null);
      })
      .catch((e) => {
        if (cancelled) return;
        publishLocationRegistration(
          null,
          e instanceof Error ? e.message : 'بارگذاری فرم ثبت محل کارورزی ناموفق بود',
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
