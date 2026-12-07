const KMS = "http://127.0.0.1:4032";
const KID = "22222222-aaaa-bbbb-cccc-000000000001";
const SECRET = "8606fa4615927e667c9b1aa60530da1ebb4249a60ec94aed";
async function call(label, headers, body) {
  const r = await fetch(`${KMS}/api/v1/kms/internal/flow/knowledge-submitted`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  console.log(`${label}: ${r.status} ${t.slice(0, 200)}`);
}
await call("cb.no_secret", {}, { knowledge_id: KID, instance_id: "0436b135-7bae-4cf3-920d-866784ea3390", decision: "SUBMIT_STANDARD", idempotency_key: "qa-qa-gate-nosec-1" });
await call("cb.wrong_secret", { "x-internal-secret": "wrong-secret-value" }, { knowledge_id: KID, instance_id: "0436b135-7bae-4cf3-920d-866784ea3390", decision: "SUBMIT_STANDARD", idempotency_key: "qa-qa-gate-wrong-1" });
await call("cb.invalid_business", { "x-internal-secret": SECRET }, { knowledge_id: "00000000-0000-4000-8000-00000000dead", instance_id: "0436b135-7bae-4cf3-920d-866784ea3390", decision: "SUBMIT_STANDARD", idempotency_key: "qa-qa-gate-bad-1" });
