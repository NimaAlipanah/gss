
const BASE_ENTITY_PROFILES = '/api/v1/base-entity/profiles';

export interface BaseEntityProfileItem {
    rowId: number;
    prRandId: string | null;
    orRandId: string | null;
    organName?: string;
    orPath: string[] | null;
    branch: string;
    status: number;
    meta: Record<string, unknown> | null;
    createdAt: string | null;
}

export async function fetchProfilesByPersonRandId(prRandId: string): Promise<BaseEntityProfileItem[]> {
    const sp = new URLSearchParams();
    sp.set('pr_rand_id', prRandId);
    sp.set('limit', '100');
    sp.set('page', '1');
    const res = await fetch(`${BASE_ENTITY_PROFILES}?${sp.toString()}`, { credentials: 'include' });
    if (!res.ok) throw new Error('خطا در دریافت پروفایل‌ها از base-entity');
    const json = await res.json().catch(() => ({}));
    const data = (json as { data?: BaseEntityProfileItem[] }).data ?? [];
    return Array.isArray(data) ? data : [];
}