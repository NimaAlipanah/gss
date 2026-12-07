const url = "http://127.0.0.1:4032/api/v1/kms/content-reports/dd078c49-7cdd-4946-98e1-d203b89356c1/decide";
const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-User-Id": "22222222-aaaa-bbbb-cccc-000000000002",
    "X-Username": "qa-expert",
    "X-Active-Role": "apps.kms.roles.expert@IR2O5",
    "X-User-Roles": "apps.kms.roles.expert@IR2O5",
    "X-Workspace-Id": "cb6aa868-3f2c-4d1e-9a5b-1c2d3e4f5a6b",
  },
  body: JSON.stringify({ decision: "approve" }),
});
const text = await res.text();
console.log("STATUS=" + res.status);
console.log("HEADERS:");
for (const [k, v] of res.headers.entries()) console.log("  " + k + ": " + v);
console.log("BODY=" + JSON.stringify(text));
