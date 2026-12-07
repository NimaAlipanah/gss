/* GSS QA E2E driver — read-only on product code; evidence logger. */
const RT = "http://127.0.0.1:4021";
const KMS = "http://127.0.0.1:4032";
const MON = "http://127.0.0.1:4023";
const WS = "cb6aa868-3e9b-4484-bb66-888e954a1e0e";
const SECRET = "8606fa4615927e667c9b1aa60530da1ebb4249a60ec94aed";
const FLOW_KEY = "kms.knowledge.lifecycle.v2";
const KID = "22222222-aaaa-bbbb-cccc-000000000001";
const USER = "11111111-aaaa-bbbb-cccc-000000000001";

const results = [];
function log(step, data) {
  results.push({ step, ...data });
  console.log(`\n=== ${step} ===`);
  console.log(JSON.stringify(data, null, 1).slice(0, 1500));
}

async function call(name, url, opts = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      method: opts.method || "GET",
      headers: { "content-type": "application/json", ...(opts.headers || {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const text = await r.text();
    let j; try { j = JSON.parse(text); } catch { j = text; }
    return { step: name, http: r.status, ms: Date.now() - t0, body: j };
  } catch (e) {
    return { step: name, http: 0, ms: Date.now() - t0, error: String(e) };
  }
}

const H = { "X-User-Id": USER, "X-Workspace-Id": WS, "X-Active-Role": "apps.kms.roles.author@IR2O2", "X-User-Roles": "apps.kms.roles.author@IR2O2" };
const HS = { "x-internal-secret": SECRET };

(async () => {
  // 0) services
  for (const [n, u] of [["gateway", "http://127.0.0.1:4000/health"], ["kms", KMS + "/health"], ["runtime", RT + "/health"], ["monitor", MON + "/health"]]) {
    log(`health.${n}`, await call(n, u));
  }

  // 1) start flow
  log("start", await call("start", `${RT}/api/v1/flow-runtime/business/flows/${FLOW_KEY}/start`, {
    method: "POST", headers: H,
    body: { subjectType: "knowledge", subjectId: KID, initialData: { knowledge_id: KID, round_snapshot: { expert_count: 1, max_auto_replace: 3 } }, userId: USER, userRole: "apps.kms.roles.author@IR2O2" },
  }));

  const startRes = results[results.length - 1];
  const body = startRes.body || {};
  const d = body.data || {};
  const INSTANCE = d.instanceId || body.flowInstanceId || body.instanceId;
  log("instance_id", { INSTANCE });
  if (!INSTANCE) { writeOut(); return; }

  // 2) SUBMIT_STANDARD
  log("advance.submit", await call("advance.submit", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { action: "SUBMIT_STANDARD", actorUserId: USER, actorRole: "apps.kms.roles.author@IR2O2" },
  }));

  // 3) pump cb_submit_standard
  log("advance.cb_submit", await call("advance.cb_submit", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { actorUserId: USER, actorRole: "apps.kms.roles.author@IR2O2" },
  }));

  // 4) pump enter_under_review
  log("advance.round_entered", await call("advance.round_entered", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { actorUserId: USER, actorRole: "apps.kms.roles.author@IR2O2" },
  }));

  // 5) instance state
  log("instance.state", await call("instance.state", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}`, { headers: H }));

  // 6) direct callback without secret (gate sanity)
  log("cb.no_secret", await call("cb.no_secret", `${KMS}/api/v1/kms/internal/flow/review-decided`, {
    method: "POST", headers: {},
    body: { knowledge_id: KID, instance_id: INSTANCE, decision: "APPROVE", idempotency_key: "qa-nosec-1" },
  }));

  // 7) direct callback with secret (review-decided APPROVE per seat)
  let seats = 0;
  for (let i = 0; i < 6; i++) {
    const r = await call(`cb.review_decided_${i}`, `${KMS}/api/v1/kms/internal/flow/review-decided`, {
      method: "POST", headers: HS,
      body: { knowledge_id: KID, instance_id: INSTANCE, decision: "APPROVE", score: 4, idempotency_key: `qa-appr-${i}` },
    });
    log(`cb.review_decided_${i}`, r);
    const b = r.body || {};
    if (b.status === "PUBLISHED") { seats = i + 1; break; }
    if (b.status && b.status !== "UNDER_REVIEW") { seats = i + 1; break; }
  }

  // 8) monitor history
  log("monitor.history", await call("monitor.history", `${MON}/api/v1/flow-monitor/instances/${INSTANCE}`));

  // 9) DB mirror
  writeOut();

  function writeOut() {
    fsOut(JSON.stringify({ instance: INSTANCE, results }, null, 2));
  }
})().catch(e => { console.error(e); writeOut(); });

const fs = require("fs");
function fsOut(s) {
  fs.writeFileSync(__dirname + "/e2e-results.json", s);
  console.log("\nWROTE e2e-results.json");
}
