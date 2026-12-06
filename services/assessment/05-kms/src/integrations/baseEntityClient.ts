/**
 * Base Entity (:4001) client — HRM/SIDA personnel & student inquiry + organ_path.
 * No local `upro` table: all person/org truth comes from Base Entity over HTTP.
 * Fail-closed: no KMS_ALLOW_MEMORY fallback; unreachable → 503.
 */

export type GatewayHeaders = {
  userId?: string;
  username?: string;
  activeRole?: string;
  roles?: string[];
  workspaceId?: string;
  cookie?: string;
  authorization?: string;
};

export type PersonInquiryResult = {
  ok: boolean;
  source: "hrm" | "sida" | "base-entity";
  national_id: string;
  full_name?: string;
  organ_path?: string;
  employment_status?: string;
  participant_type: "teacher" | "student";
  raw?: unknown;
  error?: string;
};

function baseUrl(): string {
  return (process.env.BASE_ENTITY_URL || "http://127.0.0.1:4001").replace(/\/+$/, "");
}

function internalSecret(): string {
  return (
    process.env.BASE_ENTITY_INTERNAL_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    ""
  ).trim();
}

function gatewayHdrs(h: GatewayHeaders): Record<string, string> {
  const out: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (h.userId) out["X-User-Id"] = h.userId;
  if (h.username) out["X-Username"] = h.username;
  if (h.activeRole) out["X-Active-Role"] = h.activeRole;
  if (h.roles?.length) out["X-User-Roles"] = h.roles.join(",");
  if (h.workspaceId) out["X-Workspace-Id"] = h.workspaceId;
  if (h.cookie) out.cookie = h.cookie;
  if (h.authorization) out.authorization = h.authorization;
  return out;
}

async function internalPost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const secret = internalSecret();
  if (!secret) {
    throw Object.assign(new Error("BASE_ENTITY_INTERNAL_SECRET is required"), { status: 503 });
  }
  const url = `${baseUrl()}/api/v1/base-entity/internal/lookup/${path.replace(/^\/+/, "")}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Internal-Secret": secret,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "base-entity unreachable";
    throw Object.assign(new Error(message), { status: 503 });
  }
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok || json.ok === false) {
    throw Object.assign(new Error(json.message || `base-entity HTTP ${res.status}`), {
      status: res.status >= 500 ? 503 : res.status,
    });
  }
  return json.data as T;
}

/** Resolve organ display/details by path — never from a local upro table. */
export async function fetchOrganByPath(
  organPath: string,
  gateway: GatewayHeaders
): Promise<{ path: string; name?: string } | null> {
  const url = `${baseUrl()}/api/v1/base-entity/organs/by-paths?paths=${encodeURIComponent(organPath)}`;
  try {
    const res = await fetch(url, { method: "GET", headers: gatewayHdrs(gateway) });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      data?: Record<string, { name?: string; path?: string } | string>;
    };
    if (!res.ok || !json.data) return null;
    const row = json.data[organPath];
    if (!row) return null;
    if (typeof row === "string") return { path: organPath, name: row };
    return { path: row.path || organPath, name: row.name };
  } catch (err) {
    const message = err instanceof Error ? err.message : "base-entity unreachable";
    throw Object.assign(new Error(message), { status: 503 });
  }
}

/**
 * HRM (teacher) or SIDA (student) inquiry via Base Entity internal lookup.
 */
export async function inquireParticipant(input: {
  national_id: string;
  participant_type: "teacher" | "student";
  gateway: GatewayHeaders;
}): Promise<PersonInquiryResult> {
  const national_id = String(input.national_id || "").trim();
  const participant_type = input.participant_type;

  try {
    if (participant_type === "student") {
      const data = await internalPost<Record<string, unknown>>("totalschool-students/lookup", {
        nationalcode: national_id,
        fields: ["nationalcode", "firstname", "lastname", "sextype_id"],
      });
      const full_name = [data?.firstname, data?.lastname].filter(Boolean).join(" ").trim();
      return {
        ok: true,
        source: "sida",
        national_id,
        full_name: full_name || undefined,
        participant_type,
        raw: data,
      };
    }

    const data = await internalPost<Record<string, unknown>>("personnel/lookup-by-national-id", {
      nationalId: national_id,
      nationalcode: national_id,
    });
    return {
      ok: true,
      source: "hrm",
      national_id,
      full_name: String(data?.displayName || data?.full_name || "").trim() || undefined,
      organ_path: String(data?.organPath || data?.orPath || "").trim() || undefined,
      employment_status: String(data?.employmentStatus || data?.status || "").trim() || undefined,
      participant_type,
      raw: data,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "base-entity inquiry failed";
    const status = (err as { status?: number })?.status;
    return {
      ok: false,
      source: "base-entity",
      national_id,
      participant_type,
      error: status === 503 ? message : message,
    };
  }
}
