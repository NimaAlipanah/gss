/* GSS QA wave-4b fresh E2E driver. */
const fs = require("fs");
const RT = "http://127.0.0.1:4021";
const KMS = "http://127.0.0.1:4032";
const MON = "http://127.0.0.1:4023";
const WS = "cb6aa868-3e9b-4484-bb66-888e954a1e0e";
const SECRET = "8606fa4615927e667c9b1aa60530da1ebb4249a60ec94aed";
const FLOW_KEY = "kms.knowledge.lifecycle.v2";
const KID = "33333333-aaaa-bbbb-cccc-000000000001";
const USER = "33333333-aaaa-bbbb-cccc-000000000001";
const ROLE = "apps.kms.roles.author@IR2O2";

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

const H = { "X-User-Id": USER, "X-Workspace-Id": WS, "X-Active-Role": ROLE, "X-User-Roles": ROLE };
const HS = { "x-internal-secret": SECRET };

(async () => {
  for (const [n, u] of [["gateway", "http://127.0.0.1:4000/health"], ["kms", KMS + "/health"], ["runtime", RT + "/health"], ["monitor", MON + "/health"]]) {
    log(`health.${n}`, await call(n, u));
  }

  log("start", await call("start", `${RT}/api/v1/flow-runtime/business/flows/${FLOW_KEY}/start`, {
    method: "POST", headers: H,
    body: { subjectType: "knowledge", subjectId: KID, initialData: { knowledge_id: KID, round_snapshot: { expert_count: 1, max_auto_replace: 3 } }, userId: USER, userRole: ROLE },
  }));

  const d = (results[results.length - 1].body || {}).data || {};
  const INSTANCE = d.instanceId || (results[results.length - 1].body || {}).flowInstanceId;
  log("instance_id", { INSTANCE });
  if (!INSTANCE) { writeOut(); return; }

  log("advance.submit", await call("advance.submit", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { action: "SUBMIT_STANDARD", actorUserId: USER, actorRole: ROLE },
  }));
  // pump cb_submit_standard (task.send → KMS knowledge-submitted)
  log("advance.cb_submit", await call("advance.cb_submit", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { actorUserId: USER, actorRole: ROLE },
  }));
  // pump enter_under_review (task.send → KMS round-entered)
  log("advance.round_entered", await call("advance.round_entered", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}/advance`, {
    method: "POST", headers: H, body: { actorUserId: USER, actorRole: ROLE },
  }));
  log("instance.state", await call("instance.state", `${RT}/api/v1/flow-runtime/business/instances/${INSTANCE}`, { headers: H }));
  // publish via same endpoint cb_publish would hit
  log("cb.publish_applied", await call("cb.publish_applied", `${KMS}/api/v1/kms/internal/flow/publish-applied`, {
    method: "POST", headers: HS,
    body: { knowledge_id: KID, instance_id: INSTANCE, median_score: 4, idempotency_key: "qa-4b-publish-1" },
  }));
  log("monitor.history", await call("monitor.history", `${MON}/api/v1/flow-monitor/instances/${INSTANCE}`));
  writeOut();

  function writeOut() {
    fs.writeFileSync(__dirname + "/e2e-results-4b.json", JSON.stringify({ instance: INSTANCE, results }, null, 2));
    console.log("\nWROTE e2e-results-4b.json");
  }
})().catch(e => { console.error(e); });
