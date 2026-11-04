import { Box } from '@mui/material';

type IllustrationProps = {
  height?: number;
};

/** 403 — پنجرهٔ مرورگر + قفل (flat illustration) */
export function ForbiddenIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box
      component="svg"
      viewBox="0 0 360 240"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden
      sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}
    >
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="72" cy="88" rx="52" ry="44" fill="#dbeafe" opacity="0.85" />
      <ellipse cx="296" cy="148" rx="44" ry="36" fill="#fecdd3" opacity="0.55" />

      <rect x="62" y="44" width="216" height="142" rx="18" fill="#eef2ff" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="62" y="44" width="216" height="30" rx="18" fill="#c7d2fe" />
      <rect x="62" y="60" width="216" height="14" fill="#eef2ff" />
      <circle cx="84" cy="59" r="5.5" fill="#f87171" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="102" cy="59" r="5.5" fill="#fbbf24" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="120" cy="59" r="5.5" fill="#4ade80" stroke="#1e293b" strokeWidth="1.5" />

      <rect x="88" y="96" width="164" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="88" y="122" width="164" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="88" y="148" width="108" height="16" rx="8" fill="#fff" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />

      <g transform="translate(208 128)">
        <rect x="0" y="32" width="64" height="54" rx="12" fill="#fde047" stroke="#1e293b" strokeWidth="3.5" />
        <path d="M16 32 V20 a16 16 0 0 1 32 0 v12" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="58" r="7" fill="#1e293b" />
        <rect x="28.5" y="58" width="7" height="16" rx="2" fill="#1e293b" />
      </g>

      <path d="M36 78 Q18 52 40 28" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <circle cx="32" cy="82" r="3.5" fill="#94a3b8" opacity="0.55" />
      <path d="M318 96 Q334 68 308 46" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      <path d="M312 42 l7 7 m0-7 l-7 7" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
      <path d="M48 168 l4-4 m0 4 l-4-4" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
      <circle cx="328" cy="64" r="4" fill="#6366f1" opacity="0.45" />
      <circle cx="44" cy="188" r="5" fill="#fb923c" opacity="0.4" />
    </Box>
  );
}

/** 404 — پنجرهٔ مرورگر + ذره‌بین */
export function NotFoundIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box
      component="svg"
      viewBox="0 0 360 240"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden
      sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}
    >
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="288" cy="72" rx="48" ry="40" fill="#bae6fd" opacity="0.7" />
      <ellipse cx="68" cy="160" rx="40" ry="34" fill="#ddd6fe" opacity="0.55" />

      <rect x="62" y="44" width="216" height="142" rx="18" fill="#e0f2fe" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="62" y="44" width="216" height="30" rx="18" fill="#7dd3fc" />
      <rect x="62" y="60" width="216" height="14" fill="#e0f2fe" />
      <circle cx="84" cy="59" r="5.5" fill="#f87171" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="102" cy="59" r="5.5" fill="#fbbf24" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="120" cy="59" r="5.5" fill="#4ade80" stroke="#1e293b" strokeWidth="1.5" />

      <text x="170" y="128" textAnchor="middle" fontSize="48" fontWeight="900" fill="#64748b" opacity="0.28">
        ?
      </text>
      <path d="M96 152 h148" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" strokeDasharray="9 9" />

      <g transform="translate(214 100)">
        <circle cx="40" cy="40" r="32" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
        <circle cx="40" cy="40" r="20" fill="#f0f9ff" stroke="#0ea5e9" strokeWidth="3.5" />
        <line x1="58" y1="58" x2="78" y2="78" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
      </g>

      <circle cx="40" cy="176" r="4.5" fill="#38bdf8" opacity="0.65" />
      <circle cx="324" cy="56" r="5" fill="#818cf8" opacity="0.55" />
      <path d="M308 178 l8-8 m0 8 l-8-8" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M52 48 l4-4 m0 4 l-4-4" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
    </Box>
  );
}

function ServerMonitor({ label, accent }: { label: string; accent: string }) {
  return (
    <>
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="76" cy="92" rx="46" ry="38" fill="#e9d5ff" opacity="0.55" />
      <ellipse cx="292" cy="156" rx="42" ry="34" fill="#fde68a" opacity="0.45" />
      <rect x="98" y="52" width="164" height="108" rx="14" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
      <rect x="110" y="64" width="140" height="72" rx="8" fill="#334155" />
      <text x="180" y="92" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" opacity="0.85">
        ERROR
      </text>
      <text x="180" y="122" textAnchor="middle" fontSize="28" fontWeight="900" fill={accent}>
        {label}
      </text>
      <rect x="152" y="148" width="56" height="8" rx="4" fill="#64748b" />
      <path d="M56 120 h18 v36 H56 Z" fill="#2563eb" stroke="#1e293b" strokeWidth="2.5" />
      <circle cx="65" cy="108" r="10" fill="#fde047" stroke="#1e293b" strokeWidth="2.5" />
      <path d="M286 96 h14 v48 h-14 Z" fill="#f97316" stroke="#1e293b" strokeWidth="2.5" />
      <path d="M292 88 l-8 8 8 8" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
    </>
  );
}

export function InternalServerErrorIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}>
      <ServerMonitor label="500" accent="#fbbf24" />
    </Box>
  );
}

export function BadGatewayIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}>
      <ServerMonitor label="502" accent="#fb923c" />
      <path d="M48 168 h40" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />
      <path d="M272 168 h40" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />
      <path d="M264 164 l8 8 m0-8 l-8 8" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 164 l8 8 m0-8 l-8 8" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
    </Box>
  );
}

export function ServiceUnavailableIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}>
      <ServerMonitor label="503" accent="#38bdf8" />
      <path d="M44 168 h24" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 156 v24" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <circle cx="308" cy="68" r="8" fill="#f97316" opacity="0.75" />
    </Box>
  );
}

export function GatewayTimeoutIllustration({ height = 210 }: IllustrationProps) {
  return (
    <Box component="svg" viewBox="0 0 360 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden sx={{ width: '100%', maxWidth: 340, height, display: 'block', mx: 'auto' }}>
      <ellipse cx="180" cy="218" rx="130" ry="16" fill="#0f172a" opacity="0.07" />
      <ellipse cx="288" cy="84" rx="44" ry="36" fill="#ddd6fe" opacity="0.6" />
      <circle cx="180" cy="118" r="52" fill="#fff" stroke="#1e293b" strokeWidth="3.5" />
      <circle cx="180" cy="118" r="4" fill="#1e293b" />
      <line x1="180" y1="118" x2="180" y2="88" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
      <line x1="180" y1="118" x2="204" y2="132" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" />
      <text x="180" y="188" textAnchor="middle" fontSize="30" fontWeight="900" fill="#6366f1">
        504
      </text>
      <path d="M96 176 h56" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />
      <circle cx="268" cy="168" r="10" fill="#f87171" stroke="#1e293b" strokeWidth="2.5" />
      <path d="M264 164 l8 8 m0-8 l-8 8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </Box>
  );
}
