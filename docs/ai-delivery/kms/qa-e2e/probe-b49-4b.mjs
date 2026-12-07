/* wave-4b B-49 IDOR live probes (attempt 2). */
const KMS = "http://127.0.0.1:4032";
const WS = "cb6aa868-3e9b-4484-bb66-888e954a1e0e";
const AU = "33333333-aaaa-bbbb-cccc-000000000001"; // owns DRAFT 4444…-001
const BU = "44444444-aaaa-bbbb-cccc-000000000002"; // foreign
const H = (uid, role = "apps.kms.roles.author@IR2O2") => ({
  "content-type": "application/json", "X-User-Id": uid, "X-Username": "qa",
  "X-Active-Role": role, "X-User-Roles": role, "X-Workspace-Id": WS,
});
async function p(label, method, path, headers, body) {
  const r = await fetch(`${KMS}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  console.log(`${label}: ${method} ${path} -> ${r.status} ${t.slice(0, 150)}`);
}
await p("B49-foreign-B-reads-A-draft", "GET", "/api/v1/kms/knowledge/44444444-aaaa-bbbb-cccc-000000000001", H(BU));
await p("B49-reader-B-reads-A-draft", "GET", "/api/v1/kms/knowledge/44444444-aaaa-bbbb-cccc-000000000001", H(BU, "apps.kms.roles.reader@IR2O2"));
await p("B49-foreign-A-reads-B-2222(pub)", "GET", "/api/v1/kms/knowledge/22222222-aaaa-bbbb-cccc-000000000001", H(AU));
await p("B49-own-A-reads-draft", "GET", "/api/v1/kms/knowledge/44444444-aaaa-bbbb-cccc-000000000001", H(AU));
