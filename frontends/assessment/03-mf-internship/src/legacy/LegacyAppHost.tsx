/**
 * LegacyAppHost
 *
 * Boots the original internship prototype (legacy-prototype/**) exactly as it
 * ran before — but fully self-contained inside this project (no CDNs):
 *   - Tailwind is compiled locally at build time (src/legacy/tailwind.css).
 *   - Material Symbols + Vazirmatn come from local @fontsource packages.
 *   - The prototype's own styles.css drives the look & feel.
 * The data layer is connected to the real backend via the createStore gateway
 * (see shims.setLegacyGateway / legacyAuth), so the UI/UX is byte-for-byte the
 * original while the services are wired underneath.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { bootstrapRealSessionWithRetry, isLegacySsoSessionActive } from './legacyAuth';
import { isRemoteModelsBootstrapFresh } from './remoteModelsBootstrap';
import { internshipLegacyGateway } from './legacyGateway';
import { invalidateTimingCasesCache } from './timingCasesCache';
import { LegacyRoleBar } from './LegacyRoleBar';
import { HqEmbedController } from './HqEmbedController';
import { InternshipReviewDecisionController } from './InternshipReviewDecisionController';
import { InternshipGuidesEmbedController } from './InternshipGuidesEmbedController';
import { ManagerSchoolProfileEmbedController } from './ManagerSchoolProfileEmbedController';
import { InternshipPermitFlowTimelineEmbedController } from './InternshipPermitFlowTimelineEmbedController';
import { InternshipLocationFlowTimelineEmbedController } from './InternshipLocationFlowTimelineEmbedController';
import { InternshipStaffAssignmentFlowTimelineEmbedController } from './InternshipStaffAssignmentFlowTimelineEmbedController';
import { InternshipGradeFlowTimelineEmbedController } from './InternshipGradeFlowTimelineEmbedController';
import { InternshipCertificateEmbedController } from './InternshipCertificateEmbedController';
import { GradeCertificateInlineEmbedController } from './GradeCertificateInlineEmbedController';
import { InternshipPermitFormSpecBridge } from './InternshipPermitFormSpecBridge';
import { InternshipLocationRegistrationFormSpecBridge } from './InternshipWorkflowFormSpecBridge';
import { InternshipModuleAccessBridge } from './InternshipModuleAccessBridge';
import { SurveyExcelBridge } from './SurveyExcelBridge';
import { InternshipPermitPrintHost } from './InternshipPermitPrintHost';
import {
  LegacyBootstrapLoader,
  LegacyBootstrapRetry,
  type BootstrapFailureKind,
} from './LegacyBootstrapScreen';
import { AUTH_LOGOUT_URL, LOGIN_PATH } from '../api/config';
import { INTERNSHIP_BINA_PLATFORM_TITLE_FA } from '../config/internshipAppBranding';
import { env } from '../env';
import { setLegacyGateway } from './shims';
import './tailwind.css';
import '../../legacy-prototype/styles.css';
import LegacyApp from './legacyBundle';

type BootPhase = 'booting' | 'ready' | 'failed';

function ensureMaterialSymbolsClass(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('legacy-material-symbols-style')) return;
  const style = document.createElement('style');
  style.id = 'legacy-material-symbols-style';
  style.textContent = `
    .material-symbols-outlined {
      font-family: 'Material Symbols Outlined';
      font-weight: normal;
      font-style: normal;
      line-height: 1;
      letter-spacing: normal;
      text-transform: none;
      display: inline-block;
      white-space: nowrap;
      word-wrap: normal;
      direction: ltr;
      -webkit-font-feature-settings: 'liga';
      -webkit-font-smoothing: antialiased;
      font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
    }`;
  document.head.appendChild(style);
}

export default function LegacyAppHost() {
  const { user: ssoUser, loading: authLoading } = useAuth();
  const [bootPhase, setBootPhase] = useState<BootPhase>('booting');
  const [bootAttempt, setBootAttempt] = useState(0);
  const [bootFailureReason, setBootFailureReason] = useState<BootstrapFailureKind>(undefined);
  const lastBootKeyRef = useRef<string | null>(null);

  const runBootstrap = useCallback(async (cancelled: () => boolean) => {
    setBootPhase('booting');
    setBootFailureReason(undefined);
    const result = await bootstrapRealSessionWithRetry({
      maxAttempts: 30,
      initialDelayMs: 60,
      maxDelayMs: 900,
    });
    if (cancelled()) return;
    if (result.mode === 'real') {
      setBootFailureReason(undefined);
      setBootPhase('ready');
      return;
    }
    setBootFailureReason(result.reason);
    setBootPhase('failed');
  }, []);

  useEffect(() => {
    document.body.className = 'rtl-lang fa-font';
    const w = window as unknown as { ClientAppConfig?: Record<string, unknown> };
    w.ClientAppConfig = w.ClientAppConfig || {};
    w.ClientAppConfig.APP_RAYA_SERVICE_ID = 'internship.medu.ir';
    w.ClientAppConfig.LEGACY_DEV_LOGIN = env.ALLOW_DEMO_LOGIN;
    w.ClientAppConfig.LOGIN_PATH = LOGIN_PATH;
    w.ClientAppConfig.AUTH_LOGOUT_URL = AUTH_LOGOUT_URL;
    w.ClientAppConfig.INTERNSHIP_BINA_PLATFORM_TITLE_FA = INTERNSHIP_BINA_PLATFORM_TITLE_FA;

    ensureMaterialSymbolsClass();
    setLegacyGateway(internshipLegacyGateway);
    (window as unknown as Record<string, unknown>).__INTERNSHIP_INVALIDATE_TIMING_CACHE__ =
      invalidateTimingCasesCache;
  }, []);

  useEffect(() => {
    if (authLoading || !ssoUser) return undefined;

    const bootKey = `${String(ssoUser.id)}:${String(ssoUser.activeRole ?? '')}:${bootAttempt}`;
    if (
      bootKey === lastBootKeyRef.current &&
      isLegacySsoSessionActive() &&
      isRemoteModelsBootstrapFresh()
    ) {
      setBootPhase('ready');
      return undefined;
    }

    lastBootKeyRef.current = bootKey;
    let cancelled = false;
    void runBootstrap(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [authLoading, ssoUser?.id, ssoUser?.activeRole, bootAttempt, runBootstrap]);

  useEffect(
    () => () => {
      setLegacyGateway(null);
    },
    [],
  );

  useEffect(() => {
    const onRestore = () => setBootAttempt((n) => n + 1);
    window.addEventListener('internship:restore-sso-session', onRestore);
    return () => window.removeEventListener('internship:restore-sso-session', onRestore);
  }, []);

  const handleRetry = () => setBootAttempt((n) => n + 1);

  if (bootPhase === 'booting') {
    return <LegacyBootstrapLoader />;
  }

  if (bootPhase === 'failed') {
    return <LegacyBootstrapRetry reason={bootFailureReason} onRetry={handleRetry} />;
  }

  return (
    <>
      <LegacyRoleBar />
      <LegacyApp />
      <HqEmbedController />
      <InternshipReviewDecisionController />
      <InternshipGuidesEmbedController />
      <ManagerSchoolProfileEmbedController />
      <InternshipPermitFlowTimelineEmbedController />
      <InternshipLocationFlowTimelineEmbedController />
      <InternshipStaffAssignmentFlowTimelineEmbedController />
      <InternshipGradeFlowTimelineEmbedController />
      <InternshipCertificateEmbedController />
      <GradeCertificateInlineEmbedController />
      <InternshipPermitFormSpecBridge />
      <InternshipLocationRegistrationFormSpecBridge />
      <InternshipModuleAccessBridge />
      <SurveyExcelBridge />
      <InternshipPermitPrintHost />
    </>
  );
}
