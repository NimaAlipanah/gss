/** Short Persian label from IAM role notation leaf. */
const FA: Record<string, string> = {
  system_admin: "مدیر سیستم",
  knowledge_manager: "مدیر دانش",
  kms_team_manager: "مدیر تیم دانش",
  kms_team_member: "عضو تیم دانش",
  expert: "خبره / داور",
  author: "ثبت‌کننده",
  reader: "مخاطب",
};

export function roleLeaf(notation: string | null | undefined): string {
  const r = String(notation || "");
  const at = r.indexOf("@");
  const branch = at === -1 ? r : r.slice(0, at);
  const parts = branch.split(".");
  return parts[parts.length - 1] || branch;
}

export function roleLabelFa(notation: string | null | undefined): string {
  const leaf = roleLeaf(notation);
  return FA[leaf] || leaf || "—";
}
