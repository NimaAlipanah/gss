import { existsSync, readFileSync } from "fs";
import path from "path";

export interface SpecCatalog {
  folder: string;
  index: unknown;
  flows: unknown[];
  forms: unknown[];
}

function findSpecRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 8; i += 1) {
    const candidate = path.join(dir, "specs", "medu-apps", "legal", "lims");
    if (existsSync(path.join(candidate, "index.spec.json"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error("specs/medu-apps/legal/lims not found");
}

export function loadSpecCatalog(from = __dirname): SpecCatalog {
  const root = findSpecRoot(from);
  const index = JSON.parse(readFileSync(path.join(root, "index.spec.json"), "utf8")) as {
    flows: { path: string }[];
    forms: { path: string }[];
  };
  const read = (rel: string) => JSON.parse(readFileSync(path.join(root, rel), "utf8"));
  return {
    folder: root,
    index,
    flows: index.flows.map((item) => read(item.path)),
    forms: index.forms.map((item) => read(item.path)),
  };
}
