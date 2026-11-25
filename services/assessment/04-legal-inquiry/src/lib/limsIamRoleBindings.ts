/**
 * Canonical IAM → flow role map (UPRO / FE ROLE_TABLE keys).
 * Short keys like apps.legal-inquiry.roles.expert are legacy — canonicalize before lookup.
 */

export const CANONICAL_LIMS_IAM_FLOW_BINDINGS: Readonly<Record<string, string>> = {
  "apps.legal-inquiry.roles.legal-inquiry:director": "DIRECTOR_GENERAL",
  "apps.legal-inquiry.roles.legal-inquiry:expert": "LEGAL_EXPERT",
  "apps.legal-inquiry.roles.legal-inquiry:expert-province": "LEGAL_EXPERT",
  "apps.legal-inquiry.roles.legal-inquiry:app-manager": "ADMIN",
  "apps.legal-inquiry.roles.legal-inquiry:auditor": "AUDITOR",
  "apps.legal-inquiry.roles.legal-inquiry:cultural": "APPLICANT",
  "roles.student": "APPLICANT",
  "roles.admin": "APPLICANT",
};

const SHORT_PREFIX = "apps.legal-inquiry.roles.";
const CANON_PREFIX = "apps.legal-inquiry.roles.legal-inquiry:";

/** Rewrite shortened campaign keys to legal-inquiry:<leaf> form. */
export function canonicalizeLimsIamRoleKey(roleNotation: string): string {
  const spec = String(roleNotation).split("@")[0]?.trim().toLowerCase() ?? "";
  if (!spec) return "";
  if (spec.startsWith(CANON_PREFIX) || spec.startsWith("roles.")) return spec;
  if (spec.startsWith(SHORT_PREFIX)) {
    const leaf = spec.slice(SHORT_PREFIX.length);
    if (leaf && !leaf.includes(":")) return `${CANON_PREFIX}${leaf}`;
  }
  return spec;
}

export function isShortenedLimsIamRoleKey(roleNotation: string): boolean {
  const spec = String(roleNotation).split("@")[0]?.trim().toLowerCase() ?? "";
  return spec.startsWith(SHORT_PREFIX) && !spec.startsWith(CANON_PREFIX) && !spec.includes(":");
}

/** Merge published meta bindings with canonical map (canonical wins; short keys rewritten). */
export function mergeCanonicalIamRoleBindings(
  published: Record<string, string> | undefined,
): Record<string, string> {
  const out: Record<string, string> = { ...CANONICAL_LIMS_IAM_FLOW_BINDINGS };
  for (const [rawKey, flowRole] of Object.entries(published || {})) {
    const key = canonicalizeLimsIamRoleKey(rawKey);
    if (!key || !flowRole) continue;
    if (isShortenedLimsIamRoleKey(rawKey)) continue; // drop short keys from published payload
    out[key] = String(flowRole);
  }
  return out;
}

export function resolveIamRoleToFlowRole(
  bindings: Record<string, string>,
  roleNotation: string | null | undefined,
): string | undefined {
  if (!roleNotation || !String(roleNotation).trim()) return undefined;
  const spec = String(roleNotation).split("@")[0]?.trim().toLowerCase() ?? "";
  const canonical = canonicalizeLimsIamRoleKey(spec);
  return bindings[canonical] ?? bindings[spec] ?? CANONICAL_LIMS_IAM_FLOW_BINDINGS[canonical];
}
