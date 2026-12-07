/* QA extras: publish-applied direct callback, wrong-secret, idempotent replay, DB mirror, monitor history full. */
const KMS = "http://127.0.0.1:4032";
const MON = "http://127.0.0.1:4023";
const SECRET = "8606fa4615927e667c9b1aa60530da1ebb4249a60ec94aed";
const KID = "22222222-aaaa-bbbb-cccc-000000000001";
const INSTANCE = "0436b135-7bae-4cf3-920d-866784ea3390";

async function call(name, url, opts = {}) {
  try {
    const r = await fetch(url, { method: opts.method || "GET", headers: opts.headers || {}, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const text = await r.text(); let j; try { j = JSON.parse(text); } catch { j = text; }
    console.log(`\n=== ${name} === HTTP ${r.status}\n` + JSON.stringify(j).slice(0, 900));
    return { step: name, http: r.status, body: j };
  } catch (e) { console.log(`${name} ERR ${e}`); return { step: name, http: 0, error: String(e) }; }
}
const HS = { "content-type": "application/json", "x-internal-secret": SECRET };

(async () => {
  // wrong secret
  await call("cb.wrong_secret", `${KMS}/api/v1/kms/internal/flow/publish-applied`, {
    method: "POST", headers: { "content-type": "application/json", "x-internal-secret": "wrong-secret-value" },
    body: { knowledge_id: KID, instance_id: INSTANCE, idempotency_key: "qa-wrongsec-1" },
  });
  // invalid business (unknown knowledge)
  await call("cb.invalid_business", `${KMS}/api/v1/kms/internal/flow/publish-applied`, {
    method: "POST", headers: HS,
    body: { knowledge_id: "00000000-0000-0000-0000-00000000dead", instance_id: INSTANCE, idempotency_key: "qa-badbiz-1" },
  });
  // publish-applied idempotent replay: same key twice
  const idem = { knowledge_id: KID, instance_id: INSTANCE, median_score: 4, idempotency_key: "qa-publish-1" };
  const p1 = await call("publish.1", `${KMS}/api/v1/kms/internal/flow/publish-applied`, { method: "POST", headers: HS, body: idem });
  const p2 = await call("publish.replay", `${KMS}/api/v1/kms/internal/flow/publish-applied`, { method: "POST", headers: HS, body: idem });
  console.log(`\nIDEMPOTENT_REPLAY first_status=${JSON.stringify(p1.body && p1.body.status)} second=${JSON.stringify(p2.body)}`);
  // monitor history
  await call("monitor.history", `${MON}/api/v1/flow-monitor/instances/${INSTANCE}`);
})().then(() => console.log("\nDONE"));
