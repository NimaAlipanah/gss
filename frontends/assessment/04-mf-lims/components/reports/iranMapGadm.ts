/** نگاشت NAME_1 GADM → فارسی — آینهٔ کارورزی (hqIranMapMacroZones). */
const PROVINCE_FA_BY_GADM_NAME: Record<string, string> = {
  Alborz: "البرز",
  Ardebil: "اردبیل",
  Bushehr: "بوشهر",
  ChaharMahallandBakhtiari: "چهارمحال و بختیاری",
  EastAzarbaijan: "آذربایجان شرقی",
  Esfahan: "اصفهان",
  Fars: "فارس",
  Gilan: "گیلان",
  Golestan: "گلستان",
  Hamadan: "همدان",
  Hormozgan: "هرمزگان",
  Ilam: "ایلام",
  Kerman: "کرمان",
  Kermanshah: "کرمانشاه",
  Khuzestan: "خوزستان",
  KohgiluyehandBuyerAhmad: "کهگیلویه و بویراحمد",
  Kordestan: "کردستان",
  Lorestan: "لرستان",
  Markazi: "مرکزی",
  Mazandaran: "مازندران",
  NorthKhorasan: "خراسان شمالی",
  Qazvin: "قزوین",
  Qom: "قم",
  RazaviKhorasan: "خراسان رضوی",
  Semnan: "سمنان",
  SistanandBaluchestan: "سیستان و بلوچستان",
  SouthKhorasan: "خراسان جنوبی",
  Tehran: "تهران",
  WestAzarbaijan: "آذربایجان غربی",
  Yazd: "یزد",
  Zanjan: "زنجان",
};

export function provinceFaFromGadmName(gadmName: string): string {
  const key = String(gadmName || "").trim();
  return PROVINCE_FA_BY_GADM_NAME[key] || key;
}

export function normalizeProvinceLabel(raw: string): string {
  return raw
    .trim()
    .replace(/\u064a/g, "\u06cc")
    .replace(/\u0643/g, "\u06a9")
    .replace(/\u200c/g, " ")
    .replace(/\s+/g, " ")
    .replace(/کهکیلویه/g, "کهگیلویه");
}

export function stripLeadingOstan(s: string): string {
  return normalizeProvinceLabel(s).replace(/^استان\s+/u, "");
}

export function canonicalGeoName(geoName: string): string {
  return stripLeadingOstan(normalizeProvinceLabel(geoName));
}

export function compactProvinceKey(raw: string): string {
  return canonicalGeoName(raw).replace(/\s+/g, "");
}
