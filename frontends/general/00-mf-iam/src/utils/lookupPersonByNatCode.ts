import { BaseEntityOrganItem } from "../api/client";

// export interface BaseEntityProfileItem {
//     rowId: number;
//     prRandId: string | null;
//     orRandId: string | null;
//     organName?: string;
//     orPath: string[] | null;
//     branch: string;
//     status: number;
//     meta: Record<string, unknown> | null;
//     createdAt: string | null;
// }
export type PersonLookupResult = { randId: string; displayName?: string } | null;
const organPathDisplay = (o: BaseEntityOrganItem) => (o.path && (o.path[0] ?? (o as { path?: string[] }).path?.[0])) || '';
export const organOptionLabel = (o: BaseEntityOrganItem) => (o.name ? `${o.name} — ${organPathDisplay(o)}` : organPathDisplay(o) || '—');


const BASE_ENTITY_PERSONS = '/api/v1/base-entity/persons';

export async function lookupPersonByNatCode(natCode: string): Promise<{ randId: string; displayName?: string } | null> {
    const q = natCode.trim();
    if (!q) return null;
    const res = await fetch(`${BASE_ENTITY_PERSONS}?natcode=${encodeURIComponent(q)}&limit=1`, { credentials: 'include' });
    if (!res.ok) throw new Error('خطا در استعلام از base-entity');
    const json = await res.json();
    const data = json?.data;
    if (!Array.isArray(data) || data.length === 0) return null;
    const p = data[0];
    const randId = p?.randId ?? p?.rand_id;
    if (!randId) return null;
    const fname = p?.firstName ?? p?.fname ?? '';
    const lname = p?.lastName ?? p?.lname ?? '';
    return { randId: String(randId), displayName: `${fname} ${lname}`.trim() || String(randId) };
}

