/**
 * ارزیابی نود task.router با ادغام formData در context (مثلاً schoolCategory داخل formData).
 */

export function mergeRuntimeContextForRouter(ctx: Record<string, unknown>): Record<string, unknown> {
  const fd =
    ctx.formData && typeof ctx.formData === 'object'
      ? (ctx.formData as Record<string, unknown>)
      : {};
  return { ...ctx, ...fd };
}

/** همان منطق AdvanceInstance: شرط ساده "var == 'value'" نسبت به context تخت‌شده */
export function evaluateRouterCondition(condition: string, ctx: Record<string, unknown>): boolean {
  const merged = mergeRuntimeContextForRouter(ctx);
  const trimmed = (condition || '').trim();
  if (!trimmed) return false;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  const eq = trimmed.indexOf('==');
  if (eq === -1) return false;
  const left = trimmed.slice(0, eq).trim();
  const right = trimmed.slice(eq + 2).trim();
  const value = left ? merged[left] : undefined;
  const expected =
    right.startsWith("'") && right.endsWith("'") ? right.slice(1, -1) : right;
  return String(value) === String(expected);
}

export type RouterNodeDef = {
  type?: string;
  config?: {
    conditions?: Array<{ condition?: string; next?: string }>;
    default?: string;
  };
  conditions?: Array<{ condition?: string; next?: string }>;
  default?: string;
};

export function resolveRouterNextNode(routerNode: RouterNodeDef, ctx: Record<string, unknown>): string | null {
  const config = (routerNode.config || {}) as Record<string, unknown>;
  const conditions = (config.conditions || routerNode.conditions) as
    | Array<{ condition?: string; next?: string }>
    | undefined;
  const defaultNext = (config.default ?? routerNode.default) as string | undefined;
  let found: string | undefined;
  if (Array.isArray(conditions)) {
    for (const c of conditions) {
      if (c.condition && evaluateRouterCondition(c.condition, ctx)) {
        found = c.next;
        break;
      }
    }
  }
  const next = found ?? defaultNext ?? '';
  return next || null;
}
