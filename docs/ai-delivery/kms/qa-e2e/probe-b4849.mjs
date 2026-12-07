const H = {
  "Content-Type": "application/json",
  "X-Username": "qa",
};
async function probe(method, path, uid, role, body, label) {
  const res = await fetch(`http://127.0.0.1:4032/api/v1/kms/${path}`, {
    method,
    headers: {
      ...H,
      "X-User-Id": uid,
      "X-Active-Role": role,
      "X-User-Roles": role,
      "X-Workspace-Id": "cb6aa868-3f2c-4d1e-9a5b-1c2d3e4f5a6b",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  console.log(`${label}: ${method} ${path} -> ${res.status} ${text.slice(0, 300)}`);
}
// B-49: reader on UNPUBLISHED (DRAFT) row
await probe("GET", "knowledge/294319a6-f113-4347-9b29-23fc90d40dc6", "6f1c8d9e-4b2a-4e7f-8c3d-1a2b3c4d5e6f", "apps.kms.roles.reader@IR2O5", null, "B49-reader-unpub");
// B-49: author on ANOTHER user's DRAFT row
await probe("GET", "knowledge/294319a6-f113-4347-9b29-23fc90d40dc6", "6f1c8d9e-4b2a-4e7f-8c3d-1a2b3c4d5e6f", "apps.kms.roles.author@IR2O5", null, "B49-foreign-author");
// B-49: author on OWN DRAFT row
await probe("GET", "knowledge/9a02f8dc-8527-450c-9e1c-92ce192175f9", "896865c6-ec26-404d-aada-a1500e559e9c", "apps.kms.roles.author@IR2O5", null, "B49-own-author");
// B-49: reader on PUBLISHED row
await probe("GET", "knowledge/22222222-aaaa-bbbb-cccc-000000000001", "6f1c8d9e-4b2a-4e7f-8c3d-1a2b3c4d5e6f", "apps.kms.roles.reader@IR2O5", null, "B49-reader-pub");
// B-48: non-UUID user id -> expect 400 INVALID_USER_ID
await probe("POST", "knowledge", "CMPpr0001", "apps.kms.roles.author@IR2O5", { title: "qa" }, "B48-non-uuid");
// B-50: report decide approve on knowledge without runtime instance -> 409 NO_RUNTIME_INSTANCE
await probe("POST", "content-reports/dd078c49-7cdd-4946-98e1-d203b89356c1/decide", "6f1c8d9e-4b2a-4e7f-8c3d-1a2b3c4d5e6f", "apps.kms.roles.expert@IR2O5", { decision: "approve" }, "B50-report-approve-no-instance");
