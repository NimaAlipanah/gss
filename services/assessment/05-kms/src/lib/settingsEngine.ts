import { audit, listSettingsRows, upsertSetting } from "./store";

const LAYER_RANK: Record<string, number> = { L1: 1, L2: 2, L3: 3, L4: 4 };

type SettingRow = {
  key: string;
  layer: string;
  value: unknown;
  is_locked: boolean;
  history: unknown[];
  organ_path: string;
};

/** Priority: Lock (higher layer) > L4 > L3 > L2 > L1 */
export async function effectiveSetting(key: string) {
  const rows = (await listSettingsRows(key)) as SettingRow[];
  const locked = rows
    .filter((r) => r.is_locked)
    .sort((a, b) => LAYER_RANK[b.layer] - LAYER_RANK[a.layer]);
  if (locked[0]) {
    return { effective_value: locked[0].value, source_layer: locked[0].layer, is_locked: true, key };
  }
  const ranked = [...rows].sort((a, b) => LAYER_RANK[b.layer] - LAYER_RANK[a.layer]);
  if (!ranked[0]) return { effective_value: null, source_layer: null, is_locked: false, key };
  return {
    effective_value: ranked[0].value,
    source_layer: ranked[0].layer,
    is_locked: false,
    key,
  };
}

export async function putSetting(key: string, layer: string, value: unknown, userId: string) {
  const rows = (await listSettingsRows(key)) as SettingRow[];
  const prev =
    rows.find((r) => r.layer === layer && (r.organ_path || "") === "") ||
    rows.find((r) => r.is_locked);
  if (prev?.is_locked && LAYER_RANK[layer] < LAYER_RANK[String(prev.layer)]) {
    throw Object.assign(new Error("لایه قفل‌شده توسط لایه بالاتر"), { status: 403 });
  }
  const history = [
    ...((prev?.history as unknown[]) || []),
    { at: new Date().toISOString(), value: prev?.value, by: userId },
  ];
  await upsertSetting({
    key,
    layer,
    value,
    is_locked: !!prev?.is_locked && prev.layer === layer,
    history,
    organ_path: "",
    last_modified_by: userId,
  });
  await audit("settings.put", "system_settings", key, userId, prev?.value, value);
  return effectiveSetting(key);
}
