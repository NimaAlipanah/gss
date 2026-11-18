const REMINDER_TAIL = /\s*(یادآوری\s+[\d۰-۹]+\s+از\s+[\d۰-۹]+)\.?\s*$/;

export function splitNotifBody(body: string): { text: string; reminder: string | null } {
  const match = body.match(REMINDER_TAIL);
  if (!match) return { text: body, reminder: null };
  return { text: body.replace(REMINDER_TAIL, "").trim(), reminder: match[1] };
}
