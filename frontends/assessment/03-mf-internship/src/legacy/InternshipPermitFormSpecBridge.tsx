import { useEffect } from 'react';
import { getFormSpec } from '../api/flowRuntime';
import {
  PERMIT_FORM_KEY,
  PERMIT_FORM_SPEC_READY_EVENT,
  createPermitFormSpecApi,
  parsePermitFormSpec,
  type PermitFormSpecApi,
} from './permitFormSpecRuntime';

declare global {
  interface Window {
    __INTERNSHIP__?: {
      permitFormSpecApi?: PermitFormSpecApi | null;
      permitFormSpecError?: string | null;
    };
  }
}

function publish(api: PermitFormSpecApi | null, error: string | null) {
  const w = window as Window;
  w.__INTERNSHIP__ = w.__INTERNSHIP__ || {};
  w.__INTERNSHIP__.permitFormSpecApi = api;
  w.__INTERNSHIP__.permitFormSpecError = error;
  window.dispatchEvent(new CustomEvent(PERMIT_FORM_SPEC_READY_EVENT, { detail: { ready: !!api, error } }));
}

export function InternshipPermitFormSpecBridge() {
  useEffect(() => {
    let cancelled = false;

    void getFormSpec(PERMIT_FORM_KEY, undefined, { latestAnyVersion: true })
      .then((doc) => {
        if (cancelled) return;
        const parsed = parsePermitFormSpec(doc);
        publish(createPermitFormSpecApi(parsed), null);
      })
      .catch((e) => {
        if (cancelled) return;
        publish(null, e instanceof Error ? e.message : 'بارگذاری اسپک فرم ناموفق بود');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
