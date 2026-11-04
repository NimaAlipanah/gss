export function shouldBypassHttpCache(req: {
  query: Record<string, unknown>;
  get?: (name: string) => string | undefined;
}): boolean {
  if (String(req.query.nocache ?? '') === '1') return true;
  const cc = String(req.get?.('cache-control') ?? '').toLowerCase();
  return cc.includes('no-cache') || cc.includes('no-store');
}
