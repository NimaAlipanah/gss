/** برندینگ صفحهٔ ورود یکپارچه بر اساس returnUrl */
export function resolvePortalLoginBranding(returnUrl: string): {
  appTitle: string;
  appSubtitle: string;
} {
  const path = String(returnUrl || '').toLowerCase();

  if (path.includes('/internship')) {
    return {
      appTitle: 'بستر یکپارچه نوین آموزش (بینا) - کارورزی',
      appSubtitle: 'سامانه کارورزی',
    };
  }

  if (path.includes('pre-registration') || path.includes('/prereg')) {
    return {
      appTitle: 'بستر یکپارچه نوین آموزش (بینا) - پیش‌ثبت‌نام',
      appSubtitle: 'سامانه پیش‌ثبت‌نام',
    };
  }

  if (path.includes('/improvement')) {
    return {
      appTitle: 'بستر یکپارچه نوین آموزش (بینا) - ایجاد و ترمیم سابقه تحصیلی',
      appSubtitle: 'سامانه ایجاد و ترمیم سابقه تحصیلی',
    };
  }

  return {
    appTitle: 'بستر یکپارچه نوین آموزش (بینا) - ایجاد و ترمیم سابقه تحصیلی',
    appSubtitle: 'سامانه ایجاد و ترمیم سابقه تحصیلی',
  };
}
