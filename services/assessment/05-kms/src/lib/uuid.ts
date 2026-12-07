/** Platform identity columns are uuid — validate client/header ids before any cast. */
export function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(s || "")
  );
}

export function assertUuid(value: string, field: string): void {
  if (!isUuid(value)) {
    throw Object.assign(
      new Error(`${field} must be a UUID (SSO persons mapping missing)`),
      { status: 400, code: "INVALID_USER_ID" }
    );
  }
}
