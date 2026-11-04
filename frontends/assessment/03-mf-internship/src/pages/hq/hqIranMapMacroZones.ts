/**
 * نقشهٔ ادارهٔ کل ایران (GADM 4.1، ADM1) ۳۱ استان دارد و `NAME_1` انگلیسی است.
 * این فایل نگاشت انگلیسی → فارسی و ناحیه‌بندی کلان مدیریتی (شمال‌غرب / شمال / مرکز / جنوب) را نگه می‌دارد.
 */

export type IranMacroZone = 'nw' | 'north' | 'center' | 'south';

/** پالت شبیه نقشه‌های مدیریتی رایج (فیروزه‌ای، سبز، کرم، نارنجی). */
export const IRAN_MACRO_ZONE_FILL: Record<IranMacroZone, string> = {
  nw: '#3aa89e',
  north: '#9bc94a',
  center: '#f4dcc3',
  south: '#e59866',
};

/** کلید: NAME_1 در GADM41 (بدون فاصله، حساس به حروف بزرگ/کوچک). */
const PROVINCE_FA_BY_GADM_NAME: Record<string, string> = {
  Alborz: 'البرز',
  Ardebil: 'اردبیل',
  Bushehr: 'بوشهر',
  ChaharMahallandBakhtiari: 'چهارمحال و بختیاری',
  EastAzarbaijan: 'آذربایجان شرقی',
  Esfahan: 'اصفهان',
  Fars: 'فارس',
  Gilan: 'گیلان',
  Golestan: 'گلستان',
  Hamadan: 'همدان',
  Hormozgan: 'هرمزگان',
  Ilam: 'ایلام',
  Kerman: 'کرمان',
  Kermanshah: 'کرمانشاه',
  Khuzestan: 'خوزستان',
  KohgiluyehandBuyerAhmad: 'کهگیلویه و بویراحمد',
  Kordestan: 'کردستان',
  Lorestan: 'لرستان',
  Markazi: 'مرکزی',
  Mazandaran: 'مازندران',
  NorthKhorasan: 'خراسان شمالی',
  Qazvin: 'قزوین',
  Qom: 'قم',
  RazaviKhorasan: 'خراسان رضوی',
  Semnan: 'سمنان',
  SistanandBaluchestan: 'سیستان و بلوچستان',
  SouthKhorasan: 'خراسان جنوبی',
  Tehran: 'تهران',
  WestAzarbaijan: 'آذربایجان غربی',
  Yazd: 'یزد',
  Zanjan: 'زنجان',
};

const ZONE_BY_GADM_NAME: Record<string, IranMacroZone> = {
  // شمال‌غرب
  EastAzarbaijan: 'nw',
  WestAzarbaijan: 'nw',
  Ardebil: 'nw',
  Zanjan: 'nw',
  Kordestan: 'nw',
  Kermanshah: 'nw',
  Ilam: 'nw',
  Gilan: 'nw',
  // شمال / شمال‌شرق
  Golestan: 'north',
  Mazandaran: 'north',
  Semnan: 'north',
  NorthKhorasan: 'north',
  RazaviKhorasan: 'north',
  SouthKhorasan: 'north',
  // مرکز
  Tehran: 'center',
  Alborz: 'center',
  Qazvin: 'center',
  Qom: 'center',
  Markazi: 'center',
  Hamadan: 'center',
  Lorestan: 'center',
  ChaharMahallandBakhtiari: 'center',
  KohgiluyehandBuyerAhmad: 'center',
  Esfahan: 'center',
  // جنوب
  Khuzestan: 'south',
  Bushehr: 'south',
  Fars: 'south',
  Yazd: 'south',
  Kerman: 'south',
  Hormozgan: 'south',
  SistanandBaluchestan: 'south',
};

export function provinceFaFromGadmName(gadmName: string): string {
  const key = String(gadmName || '').trim();
  return PROVINCE_FA_BY_GADM_NAME[key] || key;
}

export function iranMacroZoneForGadmName(gadmName: string): IranMacroZone {
  const key = String(gadmName || '').trim();
  return ZONE_BY_GADM_NAME[key] || 'center';
}

export function iranMacroBaseFillForGadm(gadmName: string): string {
  return IRAN_MACRO_ZONE_FILL[iranMacroZoneForGadmName(gadmName)];
}
