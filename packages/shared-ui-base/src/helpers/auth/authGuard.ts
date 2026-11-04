import { createContext, useContext } from "react";
import type { AccessObject } from "../../types";


export function joinAppBasenamePath(basename: string, spaPath: string): string {
    const p = spaPath.startsWith('/') ? spaPath : `/${spaPath}`;
    const b = (basename || '').replace(/\/+$/, '');
    return `${b}${p}`.replace(/\/+/g, '/');
}

/** پایهٔ مسیر بدون #؛ برای URL کامل فقط pathname (+ search) برمی‌گردد. */
export function canonicalPathBase(pathFull: string): string {
    if (!pathFull) return '';
    const noHash = pathFull.split('#')[0].trim();
    try {
        if (noHash.includes('://')) {
            const u = new URL(noHash);
            const path = u.pathname + u.search;
            return path.replace(/\/+$/, '') || '/';
        }
    } catch {
        /* ignore */
    }
    return noHash.replace(/\/+$/, '') || '/';
}

export function hashFragment(pathFull: string): string {
    const i = pathFull.indexOf('#');
    return i === -1 ? '' : pathFull.slice(i + 1);
}

/** هم‌تراز با normalize fragment در IAM (pathFullWithComponentNameHash). */
export function normalizeComponentHashSegment(name: string): string {
    return name.trim().replace(/\//g, '-').replace(/\s+/g, '-');
}

export const AccessCtx = createContext<AccessObject | null>(null);

// Hooks
export function useAuth() {
    const v = useContext(AccessCtx);
    if (!v) throw new Error("useAuth must be used within <AuthGuard>");
    return v;
}

/** برای کامپوننت‌های UI که دسترسی IAM اختیاری دارند؛ خارج از AuthGuard مقدار `null` است. */
export function useOptionalAuth(): AccessObject | null {
    return useContext(AccessCtx);
}

