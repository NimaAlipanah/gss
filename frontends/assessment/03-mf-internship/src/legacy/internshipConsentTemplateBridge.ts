import {
  bootstrapInternshipConsentLocationTemplate,
  deleteHqConsentLocationTemplate,
  fetchRuntimeConsentLocationTemplate,
  getCachedConsentLocationTemplate,
  invalidateConsentLocationTemplateCache,
  putHqConsentLocationTemplate,
  type InternshipConsentLocationTemplate,
} from '../api/consentLocationTemplate';

export type InternshipConsentTemplateBridge = {
  fetchTemplate: () => Promise<InternshipConsentLocationTemplate | null>;
  saveTemplate: (payload: InternshipConsentLocationTemplate) => Promise<InternshipConsentLocationTemplate>;
  clearTemplate: () => Promise<void>;
  getCachedTemplate: () => InternshipConsentLocationTemplate | null;
  invalidateCache: () => void;
};

declare global {
  interface Window {
    __INTERNSHIP_CONSENT_TEMPLATE_API__?: InternshipConsentTemplateBridge;
  }
}

export function mountInternshipConsentTemplateBridge(): void {
  if (typeof window === 'undefined') return;

  window.__INTERNSHIP_CONSENT_TEMPLATE_API__ = {
    fetchTemplate: fetchRuntimeConsentLocationTemplate,
    saveTemplate: putHqConsentLocationTemplate,
    clearTemplate: deleteHqConsentLocationTemplate,
    getCachedTemplate: getCachedConsentLocationTemplate,
    invalidateCache: invalidateConsentLocationTemplateCache,
  };
}

export { bootstrapInternshipConsentLocationTemplate };
