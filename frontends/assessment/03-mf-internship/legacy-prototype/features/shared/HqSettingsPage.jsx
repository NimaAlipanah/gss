// ===================== HQ SETTINGS PAGE =====================

function HqSettingsPage({ user }) {
  var currentUser = user || useStore(function (s) { return s.currentUser; });

  if (!currentUser || currentUser.role !== ROLES.HQ) {
    return React.createElement(
      "div",
      { className: "rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" },
      "دسترسی به این صفحه فقط برای کاربر ستاد مجاز است.",
    );
  }

  function renderPlaceholder(title, description) {
    return React.createElement(
      "div",
      { className: "rounded-xl border border-slate-200 bg-slate-50 p-5" },
      React.createElement("h3", { className: "text-sm font-bold text-slate-900" }, title),
      React.createElement("p", { className: "mt-1 text-xs text-slate-600 leading-6" }, description),
    );
  }

  return React.createElement(
    "div",
    { className: "space-y-5 fade-in" },
    LegacyModuleReadOnlyBanner({ route: "hq-settings", user: currentUser }),
    React.createElement(
      "section",
      { className: "rounded-2xl border border-slate-200 bg-white p-5" },
      React.createElement("h1", { className: "text-xl font-black text-slate-900" }, "تنظیمات ستاد"),
      React.createElement(
        "p",
        { className: "mt-1 text-sm text-slate-600 leading-7" },
        "تنظیمات عملیاتی سامانه (از جمله فرم خام رضایت‌نامه و سیاست‌های ثبت محل کارورزی) در بخش «تنظیمات زمان اجرا» متمرکز شده‌اند."
      ),
      React.createElement(
        "div",
        { className: "mt-3" },
        React.createElement(Btn, {
          size: "sm",
          variant: "outline",
          icon: "tune",
          onClick: function () { Actions.navigate("workflows/hq-runtime"); },
        }, "رفتن به تنظیمات زمان اجرا")
      ),
    ),
    React.createElement(
      "section",
      { className: "rounded-2xl border border-slate-200 bg-white p-5 space-y-4" },
      renderPlaceholder(
        "تنظیمات گردش تأییدات",
        "این بخش برای قواعد قابل تنظیم گردش‌کار، محدودیت‌های اقدام و سیاست‌های ارجاع مرحله‌ای در نسخه بعدی تکمیل می‌شود."
      ),
      renderPlaceholder(
        "تنظیمات اعلان‌ها",
        "این بخش برای مدیریت الگوهای پیام، گیرندگان پیش‌فرض و کانال‌های اعلان در نسخه بعدی تکمیل می‌شود."
      ),
    ),
  );
}
