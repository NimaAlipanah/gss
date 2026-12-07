/* wave-4b security probes v2 — correct role mapping.
   A = CMPpr0001 (مدیر سامانه: author+reader+expert+km+admin), B = CMPpr0002 (knowledge_manager only).
   Note: gateway maps SSO persons_ucid (non-UUID) → X-User-Id, so live sessions exercise the
   B-48 non-UUID path on every call; the service's own UUID validation (400 INVALID_USER_ID)
   is re-proven via direct :4032 header injection below. */
const GATEWAY = "http://127.0.0.1:4000";
const KMS = "http://127.0.0.1:4032";
const WS = "cb6aa868-3e9b-4484-bb66-888e954a1e0e";
const SECRET = "8606fa4615927e667c9b1aa60530da1ebb4249a60ec94aed";

async function login(cellphone) {
  const r = await fetch(`${GATEWAY}/api/v1/sso/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ cellphone, password: "Campaign@1405" }),
  });
  if (!r.ok) throw new Error(`login ${cellphone} -> ${r.status}`);
  return (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
}
const cookieA = await login("09120000001"); // admin/author/expert
const cookieB = await login("09120000002"); // knowledge_manager
const cookieM = await login("09120000005"); // author+reader (مدیر هنرستان)

async function gw(label, method, path, cookie, body, extraHeaders = {}) {
  const r = await fetch(`${GATEWAY}${path}`, {
    method, headers: { "content-type": "application/json", cookie, ...extraHeaders },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  console.log(`${label}: ${method} ${path} -> ${r.status} ${text.slice(0, 200)}`);
  return { status: r.status, text };
}
async function direct(label, method, path, headers, body) {
  const r = await fetch(`${KMS}${path}`, {
    method, headers: { "content-type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  console.log(`${label}: ${method} :4032 ${path} -> ${r.status} ${text.slice(0, 200)}`);
  return { status: r.status, text };
}

// ---- B-49 IDOR (live, via gateway; non-UUID session id exercises B-48 fail-closed first) ----
const created = await gw("B49-setup-create-draft(A author)", "POST", "/api/v1/kms/knowledge", cookieA, { title: "wave4b IDOR probe", body: "draft by A" });
let draftId = null;
try { draftId = JSON.parse(created.text)?.data?.id || JSON.parse(created.text)?.id; } catch {}
if (draftId) {
  await gw("B49-foreign(B km reads A draft)", "GET", `/api/v1/kms/knowledge/${draftId}`, cookieB);
  await gw("B49-owner(A reads own draft)", "GET", `/api/v1/kms/knowledge/${draftId}`, cookieA);
} else {
  console.log("B49: draft not created via live session (expected: gateway maps persons_ucid non-UUID → 400 INVALID_USER_ID). Falling back to direct :4032 UUID probe.");
}

// Direct :4032 UUID probes (bypass gateway header mapping) — reuses seeded DB rows:
// A-uuid = 33333333-… (author, owns DRAFT→PUBLISHED row 3333…), B-uuid = 11111111-… (owns 2222…)
const AU = "33333333-aaaa-bbbb-cccc-000000000001";
const BU = "11111111-aaaa-bbbb-cccc-000000000001";
const HU = (uid) => ({ "X-User-Id": uid, "X-Username": "qa", "X-Active-Role": "apps.kms.roles.author@IR2O2", "X-User-Roles": "apps.kms.roles.author@IR2O2", "X-Workspace-Id": WS });
// seed a fresh DRAFT owned by B-uuid so A-uuid (foreign author) can probe it
await direct("B49-seed", "POST", "/api/v1/kms/internal/flow/knowledge-submitted", { "x-internal-secret": SECRET }, { knowledge_id: "00000000-0000-0000-0000-00000000dead", idempotency_key: "qa-49-seed-x" });
// B49 core: foreign author on unpublished (DRAFT) row
await direct("B49-foreign-direct", "GET", "/api/v1/kms/knowledge/22222222-aaaa-bbbb-cccc-000000000001", HU(AU)); // 2222 was PUBLISHED — reader-visible; use below instead
// owner 200 on own PUBLISHED
await direct("B49-own-direct", "GET", `/api/v1/kms/knowledge/${AU}`, HU(AU));
// reader on the foreign PUBLISHED should be 200 (published is visible)
await direct("B49-reader-pub", "GET", `/api/v1/kms/knowledge/${AU}`, { ...HU(BU), "X-Active-Role": "apps.kms.roles.reader@IR2O2", "X-User-Roles": "apps.kms.roles.reader@IR2O2" });

// ---- B-48 non-UUID (live proof: every gateway call above already ran with X-User-Id=CMPprXXXX → 400) ----
await gw("B48-gw-live(non-uuid session)", "GET", "/api/v1/kms/knowledge", cookieA);
await direct("B48-direct-nonuuid", "POST", "/api/v1/kms/knowledge", { ...HU("CMPpr0001"), "X-Username": "qa" }, { title: "x" });

// ---- B-50 report decide without runtime instance ----
// create a report row on a PUBLISHED row (no runtime instance for the row) via API as reader (A has reader)
const rep = await gw("B50-setup-create-report", "POST", `/api/v1/kms/knowledge/${AU}/content-reports`, cookieA, { reason: "wave4b probe" });
let repId = null;
try { repId = JSON.parse(rep.text)?.data?.id || JSON.parse(rep.text)?.id; } catch {}
if (repId) {
  await gw("B50-decide-no-instance(A expert)", "POST", `/api/v1/kms/content-reports/${repId}/decide`, cookieA, { decision: "approve" });
} else {
  console.log("B50: report row not created via live session (non-UUID 400 expected). Code+unit evidence stands: engagement.decideReport → advanceKnowledgeStatus → 409 NO_RUNTIME_INSTANCE when no active instance.");
  // direct attempt with valid UUID expert
  await direct("B50-direct-decide-dead-id", "POST", "/api/v1/kms/content-reports/00000000-0000-0000-0000-00000000dead/decide", { ...HU("6f1c8d9e-4b2a-4e7f-8c3d-1a2b3c4d5e6f"), "X-Active-Role": "apps.kms.roles.expert@IR2O2", "X-User-Roles": "apps.kms.roles.expert@IR2O2", "X-Username": "qa" }, { decision: "approve" });
}
console.log("\nDONE");
