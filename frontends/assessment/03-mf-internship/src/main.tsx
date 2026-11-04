import ReactDOM from 'react-dom/client';
import '@fontsource/vazirmatn/300.css';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/vazirmatn/800.css';
import '@fontsource/vazirmatn/900.css';
import '@fontsource/material-symbols-outlined/400.css';
import InternshipHost from './InternshipHost';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from './config/internshipAppBranding';
import { normalizeInternshipUrl } from './utils/internshipUrl';
import { mountInternshipFavaFileBridge } from './legacy/internshipFavaFileBridge';
import { mountInternshipConsentTemplateBridge } from './legacy/internshipConsentTemplateBridge';
import { installLegacyDomErrorGuard } from './legacy/legacyDomErrorGuard';

installLegacyDomErrorGuard();
mountInternshipFavaFileBridge();
mountInternshipConsentTemplateBridge();
normalizeInternshipUrl();
document.title = INTERNSHIP_BINA_PLATFORM_TITLE_FA;

const rootEl = document.getElementById('root')!;

ReactDOM.createRoot(rootEl).render(<InternshipHost />);
