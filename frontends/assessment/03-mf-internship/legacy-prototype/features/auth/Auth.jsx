// ===================== AUTH / LOGIN =====================

/** فقط وقتی true باشد صفحهٔ ورود تستی (seed) نمایش داده می‌شود — از LegacyAppHost ست می‌شود. */
function isLegacyDevLoginEnabled() {
  if (typeof window === "undefined") return false;
  var cfg = window.ClientAppConfig || {};
  return cfg.LEGACY_DEV_LOGIN === true;
}

function LegacySsoGateScreen() {
  React.useEffect(function () {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("internship:restore-sso-session"));
    }
  }, []);

  var loginPath =
    (typeof window !== "undefined" &&
      window.ClientAppConfig &&
      window.ClientAppConfig.LOGIN_PATH) ||
    "/login";

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="card max-w-md w-full p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-3xl">lock</span>
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          ورود از طریق سامانه یکپارچه
        </h1>
        <p className="text-sm text-slate-600 leading-7">
          برای استفاده از سامانه کارآموزی، لطفاً با حساب کاربری SSO وارد شوید.
        </p>
        <div className="flex flex-col gap-2">
          <Btn
            icon="refresh"
            onClick={function () {
              window.dispatchEvent(
                new CustomEvent("internship:restore-sso-session"),
              );
            }}
          >
            تلاش مجدد
          </Btn>
          <Btn
            variant="secondary"
            icon="login"
            onClick={function () {
              window.location.href = loginPath;
            }}
          >
            ورود به سامانه
          </Btn>
        </div>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-slate-600">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={!!disabled}
        className={`focus-ring w-full h-10 rounded-xl border px-3 text-sm bg-white transition-colors ${disabled ? "border-slate-200 text-slate-400 bg-slate-50" : "border-slate-300 text-slate-700 hover:border-slate-400"}`}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function LoginPage() {
  const users = useStore((s) => s.users || SEED_USERS);

  const SCHOOL_ROLES = [
    ROLES.STUDENT,
    ROLES.MANAGER,
    ROLES.SUPERVISOR,
    ROLES.WORKSHOP_EXPERT,
  ];
  const EXPERT_ROLES = [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT, ROLES.HQ];

  const roleMeta = {
    [ROLES.STUDENT]: { label: "هنرجو", icon: "school", color: "blue" },
    [ROLES.MANAGER]: {
      label: "مدیر هنرستان",
      icon: "manage_accounts",
      color: "purple",
    },
    [ROLES.SUPERVISOR]: {
      label: "مربی ناظر",
      icon: "supervisor_account",
      color: "teal",
    },
    [ROLES.WORKSHOP_EXPERT]: {
      label: "سرپرست کارگاه",
      icon: "engineering",
      color: "cyan",
    },
    [ROLES.REGION_EXPERT]: {
      label: "کارشناس منطقه",
      icon: "location_city",
      color: "amber",
    },
    [ROLES.PROVINCE_EXPERT]: {
      label: "کارشناس استان",
      icon: "domain",
      color: "orange",
    },
    [ROLES.HQ]: { label: "کارشناس ستاد", icon: "corporate_fare", color: "red" },
  };

  const iconColors = {
    blue: "text-blue-700 bg-blue-100",
    purple: "text-purple-700 bg-purple-100",
    teal: "text-teal-700 bg-teal-100",
    cyan: "text-cyan-700 bg-cyan-100",
    amber: "text-amber-700 bg-amber-100",
    orange: "text-orange-700 bg-orange-100",
    red: "text-red-700 bg-red-100",
  };
  const quickRoleThemes = {
    [ROLES.STUDENT]: {
      grad: "from-blue-600 to-indigo-700",
      soft: "bg-blue-50 text-blue-700 border-blue-200",
      surface: "from-blue-50/90 via-white to-indigo-50/70",
    },
    [ROLES.MANAGER]: {
      grad: "from-purple-600 to-fuchsia-700",
      soft: "bg-purple-50 text-purple-700 border-purple-200",
      surface: "from-purple-50/90 via-white to-fuchsia-50/70",
    },
    [ROLES.SUPERVISOR]: {
      grad: "from-teal-600 to-emerald-700",
      soft: "bg-teal-50 text-teal-700 border-teal-200",
      surface: "from-teal-50/90 via-white to-emerald-50/70",
    },
    [ROLES.WORKSHOP_EXPERT]: {
      grad: "from-cyan-600 to-sky-700",
      soft: "bg-cyan-50 text-cyan-700 border-cyan-200",
      surface: "from-cyan-50/90 via-white to-sky-50/70",
    },
    [ROLES.REGION_EXPERT]: {
      grad: "from-amber-500 to-orange-600",
      soft: "bg-amber-50 text-amber-700 border-amber-200",
      surface: "from-amber-50/90 via-white to-orange-50/70",
    },
    [ROLES.PROVINCE_EXPERT]: {
      grad: "from-orange-500 to-red-600",
      soft: "bg-orange-50 text-orange-700 border-orange-200",
      surface: "from-orange-50/90 via-white to-red-50/70",
    },
    [ROLES.HQ]: {
      grad: "from-rose-600 to-red-700",
      soft: "bg-rose-50 text-rose-700 border-rose-200",
      surface: "from-rose-50/90 via-white to-red-50/70",
    },
  };

  const uniqueSorted = (list) =>
    [...new Set((list || []).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "fa"),
    );
  const uniqueSortedBy = (list, sorter) =>
    [...new Set((list || []).filter(Boolean))].sort(sorter);
  const provincePrioritySort = (a, b) => {
    const rank = (name) =>
      name === "ستاد مرکزی" ? 0 : name === "تهران" ? 1 : 2;
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return String(a).localeCompare(String(b), "fa");
  };
  const roleOptions = (roles) =>
    roles.map((r) => ({ value: r, label: roleMeta[r].label }));

  const schoolUsers = users.filter(
    (u) => SCHOOL_ROLES.includes(u.role) && u.province && u.region && u.school,
  );
  const expertUsers = users.filter((u) => EXPERT_ROLES.includes(u.role));

  const [tab, setTab] = React.useState("all");

  // School-first login flow: Province -> Region -> School -> Role -> User
  const [schoolProvince, setSchoolProvince] = React.useState("");
  const [schoolRegion, setSchoolRegion] = React.useState("");
  const [schoolName, setSchoolName] = React.useState("");
  const [schoolRole, setSchoolRole] = React.useState("");

  React.useEffect(() => {
    setSchoolRegion("");
    setSchoolName("");
    setSchoolRole("");
  }, [schoolProvince]);

  React.useEffect(() => {
    setSchoolName("");
    setSchoolRole("");
  }, [schoolRegion]);

  React.useEffect(() => {
    setSchoolRole("");
  }, [schoolName]);

  const schoolProvinceOptions = uniqueSortedBy(
    schoolUsers.map((u) => u.province),
    provincePrioritySort,
  ).map((v) => ({ value: v, label: v }));
  const schoolRegionOptions = uniqueSorted(
    schoolUsers
      .filter((u) => u.province === schoolProvince)
      .map((u) => u.region),
  ).map((v) => ({ value: v, label: v }));
  const schoolNameOptions = uniqueSorted(
    schoolUsers
      .filter((u) => u.province === schoolProvince && u.region === schoolRegion)
      .map((u) => u.school),
  ).map((v) => ({ value: v, label: v }));
  const schoolRoleOptions = roleOptions(
    SCHOOL_ROLES.filter((r) =>
      schoolUsers.some(
        (u) =>
          u.province === schoolProvince &&
          u.region === schoolRegion &&
          u.school === schoolName &&
          u.role === r,
      ),
    ),
  );

  const canShowSchoolUsers = !!(
    schoolProvince &&
    schoolRegion &&
    schoolName &&
    schoolRole
  );
  const schoolCandidates = canShowSchoolUsers
    ? schoolUsers.filter(
        (u) =>
          u.province === schoolProvince &&
          u.region === schoolRegion &&
          u.school === schoolName &&
          u.role === schoolRole,
      )
    : [];

  // Expert flow: Province -> Region(optional) -> Role -> User
  const [expertProvince, setExpertProvince] = React.useState("");
  const [expertRegion, setExpertRegion] = React.useState("");
  const [expertRole, setExpertRole] = React.useState("");

  React.useEffect(() => {
    setExpertRegion("");
    setExpertRole("");
  }, [expertProvince]);

  React.useEffect(() => {
    if (expertRole !== ROLES.REGION_EXPERT) setExpertRegion("");
  }, [expertRole]);

  const expertProvinceOptions = [
    { value: "ستاد مرکزی", label: "ستاد مرکزی" },
  ].concat(
    uniqueSortedBy(
      expertUsers.filter((u) => u.role !== ROLES.HQ).map((u) => u.province),
      provincePrioritySort,
    ).map((v) => ({ value: v, label: v })),
  );

  const expertRoleList =
    expertProvince === "ستاد مرکزی"
      ? [ROLES.HQ]
      : [ROLES.REGION_EXPERT, ROLES.PROVINCE_EXPERT].filter((r) =>
          expertUsers.some(
            (u) => u.role === r && u.province === expertProvince,
          ),
        );

  const expertRoleOptions = roleOptions(expertRoleList);
  const expertRegionOptions = uniqueSorted(
    expertUsers
      .filter(
        (u) => u.role === ROLES.REGION_EXPERT && u.province === expertProvince,
      )
      .map((u) => u.region),
  ).map((v) => ({ value: v, label: v }));

  const canShowExpertUsers = !!(
    expertProvince &&
    expertRole &&
    (expertRole !== ROLES.REGION_EXPERT || expertRegion)
  );

  const expertCandidates = canShowExpertUsers
    ? expertUsers.filter((u) => {
        if (expertRole === ROLES.HQ) return u.role === ROLES.HQ;
        if (u.role !== expertRole || u.province !== expertProvince)
          return false;
        if (expertRole === ROLES.REGION_EXPERT)
          return u.region === expertRegion;
        return true;
      })
    : [];

  // One-click role-based quick access
  const quickRoles = [
    ROLES.STUDENT,
    ROLES.MANAGER,
    ROLES.SUPERVISOR,
    ROLES.WORKSHOP_EXPERT,
    ROLES.REGION_EXPERT,
    ROLES.PROVINCE_EXPERT,
    ROLES.HQ,
  ];

  // All users tab: location-based sections (province -> region -> school/section)
  const getProvinceLabel = (user) =>
    user.province || (user.role === ROLES.HQ ? "ستاد مرکزی" : "بدون استان");
  const getRegionLabel = (user) =>
    user.region || (user.role === ROLES.HQ ? "مرکز" : "بدون منطقه");
  const getSchoolLabel = (user) =>
    user.school || (user.role === ROLES.HQ ? "فاقد مدرسه" : "بدون مدرسه");

  const allUsersByLocation = uniqueSortedBy(
    users.map(getProvinceLabel),
    provincePrioritySort,
  )
    .map((province) => {
      const provinceUsers = users.filter(
        (u) => getProvinceLabel(u) === province,
      );
      const regions = uniqueSorted(provinceUsers.map(getRegionLabel))
        .map((region) => {
          const regionUsers = provinceUsers.filter(
            (u) => getRegionLabel(u) === region,
          );
          const schools = uniqueSorted(regionUsers.map(getSchoolLabel))
            .map((school) => ({
              school: school,
              users: regionUsers
                .filter((u) => getSchoolLabel(u) === school)
                .sort((a, b) =>
                  (a.name || "").localeCompare(b.name || "", "fa"),
                ),
            }))
            .filter((s) => s.users.length > 0);
          return {
            region: region,
            schools: schools,
            totalUsers: regionUsers.length,
          };
        })
        .filter((r) => r.schools.length > 0);
      return {
        province: province,
        regions: regions,
        totalUsers: provinceUsers.length,
      };
    })
    .filter((p) => p.regions.length > 0);

  const allLocationStats = {
    provinces: allUsersByLocation.length,
    regions: allUsersByLocation.reduce((sum, p) => sum + p.regions.length, 0),
    schools: allUsersByLocation.reduce(
      (sum, p) =>
        sum + p.regions.reduce((inner, r) => inner + r.schools.length, 0),
      0,
    ),
    users: users.length,
  };
  const [openProvince, setOpenProvince] = React.useState("");
  const [openRegions, setOpenRegions] = React.useState({});
  const provinceRefs = React.useRef({});

  React.useEffect(() => {
    if (allUsersByLocation.length === 0) {
      if (openProvince) setOpenProvince("");
      if (Object.keys(openRegions).length > 0) setOpenRegions({});
      return;
    }

    const provinceExists =
      !!openProvince &&
      allUsersByLocation.some((p) => p.province === openProvince);
    if (openProvince && !provinceExists) setOpenProvince("");

    setOpenRegions((prev) => {
      let changed = false;
      const next = {};

      allUsersByLocation.forEach((p) => {
        const selected = prev[p.province];
        if (!selected) return;
        const hasRegion = p.regions.some((r) => r.region === selected);
        if (hasRegion) next[p.province] = selected;
        else changed = true;
      });

      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (
        !changed &&
        prevKeys.length === nextKeys.length &&
        prevKeys.every((k) => prev[k] === next[k])
      ) {
        return prev;
      }
      return next;
    });
  }, [allUsersByLocation, openProvince]);

  const closeAllAccordions = () => {
    if (openProvince) setOpenProvince("");
    if (Object.keys(openRegions).length > 0) setOpenRegions({});
  };

  const openFirstAccordion = () => {
    if (allUsersByLocation.length === 0) return;
    const firstProvince = allUsersByLocation[0];
    if (!firstProvince) return;
    setOpenProvince(firstProvince.province);
    if (firstProvince.regions[0]) {
      setOpenRegions((prev) => ({
        ...prev,
        [firstProvince.province]: firstProvince.regions[0].region,
      }));
    }
  };

  const openProvinceSection = (province) => {
    setOpenProvince(province);
    if (!province) return;
    const data = allUsersByLocation.find((p) => p.province === province);
    if (!data || data.regions.length === 0) return;
    setOpenRegions((prev) => {
      const selected = prev[province];
      const stillValid = data.regions.some((r) => r.region === selected);
      if (stillValid) return prev;
      return { ...prev, [province]: data.regions[0].region };
    });
  };

  const toggleRegionSection = (province, region) => {
    setOpenRegions((prev) => ({
      ...prev,
      [province]: prev[province] === region ? "" : region,
    }));
  };

  const scrollToProvince = (province) => {
    openProvinceSection(province);
    const target = provinceRefs.current[province];
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const stats = {
    provinces: uniqueSorted(users.map((u) => u.province)).length,
    regions: uniqueSorted(users.map((u) => u.region)).length,
    schools: uniqueSorted(users.map((u) => u.school)).length,
    users: users.length,
  };

  const loginByUser = (user) => Actions.login(user.nationalId, user.password);

  const renderUserCard = (user, showLocationDetails) => {
    const m = roleMeta[user.role] || roleMeta[ROLES.STUDENT];
    const provinceLabel = getProvinceLabel(user);
    const regionLabel = getRegionLabel(user);
    const schoolLabel = getSchoolLabel(user);
    return (
      <div
        key={user.id}
        className="border border-slate-200 rounded-xl p-3 md:p-3.5 bg-white hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {user.name}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">
              {(user.school || user.province || "بدون محل") +
                (user.region ? " | " + user.region : "")}
            </div>
          </div>
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconColors[m.color]}`}
          >
            <span className="material-symbols-outlined text-base">
              {m.icon}
            </span>
          </div>
        </div>
        {showLocationDetails && (
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {[
              { k: "استان", v: provinceLabel },
              { k: "منطقه", v: regionLabel },
              { k: "بخش", v: schoolLabel },
            ].map((item) => (
              <div
                key={item.k}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5"
              >
                <div className="text-[10px] text-slate-500">{item.k}</div>
                <div className="text-xs font-medium text-slate-700 truncate">
                  {item.v}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <Badge variant="primary">{m.label}</Badge>
          <Btn size="sm" icon="login" onClick={() => loginByUser(user)}>
            ورود
          </Btn>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-transparent">
      <div className="hidden lg:flex lg:w-[42%] bg-gradient-to-br from-slate-900 via-blue-900 to-blue-700 flex-col justify-between p-10 text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 30%, #fff 1px, transparent 1px), radial-gradient(circle at 80% 75%, #fff 1px, transparent 1px)",
            backgroundSize: "58px 58px",
          }}
        />
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-4xl">school</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold leading-tight mb-3">
            {INTERNSHIP_BINA_PLATFORM_TITLE_FA}
          </h1>
          <p className="text-sm text-blue-100/90 max-w-md leading-7">
            ورود در این نسخه به‌صورت مرحله‌ای طراحی شده تا تفکیک استان، منطقه،
            مدرسه، نقش و کاربر کاملا شفاف باشد و انتخاب حساب‌ها سریع و بدون خطا
            انجام شود.
          </p>
        </div>
        <div className="relative grid grid-cols-2 gap-3 mt-8">
          {[
            { k: "استان", v: String(stats.provinces) },
            { k: "منطقه", v: String(stats.regions) },
            { k: "مدرسه", v: String(stats.schools) },
            { k: "کاربر تستی", v: String(stats.users) },
          ].map((s) => (
            <div
              key={s.k}
              className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3"
            >
              <div className="text-xs text-blue-100/80">{s.k}</div>
              <div className="text-xl font-bold mt-1">{s.v}</div>
            </div>
          ))}
        </div>
        <div className="relative mt-8 rounded-2xl border border-white/20 bg-white/10 p-4">
          <div className="text-sm font-semibold mb-2">الگوی UX استفاده‌شده</div>
          <ul className="text-xs text-blue-100/85 space-y-2 leading-6 list-disc pr-4">
            <li>Progressive disclosure برای جلوگیری از شلوغی و خطای انتخاب</li>
            <li>
              تقسیم‌بندی روشن با تب‌های مجزا برای سناریوهای مدرسه‌ای و کارشناسی
            </li>
            <li>نمایش کاربر نهایی قبل از ورود برای اطمینان و کاهش اشتباه</li>
          </ul>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-4 md:p-6 lg:p-8">
        <div className="w-full max-w-3xl">
          <div className="text-center mb-6 md:mb-7">
            <div className="lg:hidden w-16 h-16 bg-blue-600 rounded-3xl shadow-md flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl text-white">
                school
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              ورود سریع و مرحله‌ای
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              ابتدا محل و نقش را انتخاب کنید، سپس با یک کلیک وارد شوید
            </p>
          </div>
          <div className="card p-4 md:p-5 space-y-5">
            <div className="flex flex-wrap items-center gap-2 bg-slate-100 rounded-xl p-1.5">
              {[
                { id: "all", label: "همه کاربران", icon: "groups" },
                { id: "school", label: "ورود مدرسه‌محور", icon: "apartment" },
                { id: "expert", label: "ورود کارشناسی", icon: "domain" },
                { id: "quick", label: "ورود یک‌کلیکی نقش", icon: "bolt" },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`focus-ring inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${tab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                >
                  <span className="material-symbols-outlined text-base">
                    {t.icon}
                  </span>
                  {t.label}
                </button>
              ))}
            </div>
            {tab === "school" && (
              <div className="space-y-4 fade-in">
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 leading-6">
                  مسیر انتخاب: استان ← منطقه ← مدرسه ← نقش ← کاربر
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <SelectField
                    label="استان"
                    value={schoolProvince}
                    onChange={setSchoolProvince}
                    options={schoolProvinceOptions}
                    placeholder="استان را انتخاب کنید"
                  />
                  <SelectField
                    label="منطقه"
                    value={schoolRegion}
                    onChange={setSchoolRegion}
                    options={schoolRegionOptions}
                    placeholder="منطقه را انتخاب کنید"
                    disabled={!schoolProvince}
                  />
                  <SelectField
                    label="مدرسه"
                    value={schoolName}
                    onChange={setSchoolName}
                    options={schoolNameOptions}
                    placeholder="مدرسه را انتخاب کنید"
                    disabled={!schoolRegion}
                  />
                  <SelectField
                    label="نقش"
                    value={schoolRole}
                    onChange={setSchoolRole}
                    options={schoolRoleOptions}
                    placeholder="نقش را انتخاب کنید"
                    disabled={!schoolName}
                  />
                </div>
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                  <div className="text-xs text-slate-500 mb-2">
                    کاربران قابل ورود
                  </div>
                  {!canShowSchoolUsers ? (
                    <div className="text-sm text-slate-500">
                      برای مشاهده حساب‌ها، تمام مراحل انتخاب را تکمیل کنید.
                    </div>
                  ) : schoolCandidates.length === 0 ? (
                    <div className="text-sm text-slate-500">
                      کاربری با این فیلترها یافت نشد.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {schoolCandidates.map(renderUserCard)}
                    </div>
                  )}
                </div>
              </div>
            )}
            {tab === "expert" && (
              <div className="space-y-4 fade-in">
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 leading-6">
                  مسیر انتخاب: استان/ستاد ← نقش کارشناسی ← (در نقش منطقه: منطقه)
                  ← کاربر
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <SelectField
                    label="استان / ستاد"
                    value={expertProvince}
                    onChange={setExpertProvince}
                    options={expertProvinceOptions}
                    placeholder="محل کارشناسی را انتخاب کنید"
                  />
                  <SelectField
                    label="نقش"
                    value={expertRole}
                    onChange={setExpertRole}
                    options={expertRoleOptions}
                    placeholder="نقش کارشناسی را انتخاب کنید"
                    disabled={!expertProvince}
                  />
                  <SelectField
                    label="منطقه"
                    value={expertRegion}
                    onChange={setExpertRegion}
                    options={expertRegionOptions}
                    placeholder="منطقه را انتخاب کنید"
                    disabled={expertRole !== ROLES.REGION_EXPERT}
                  />
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 leading-6">
                    {expertRole === ROLES.REGION_EXPERT
                      ? "برای ورود کارشناس منطقه، انتخاب منطقه الزامی است."
                      : expertRole === ROLES.PROVINCE_EXPERT
                        ? "برای کارشناس استان، انتخاب منطقه نیاز نیست."
                        : expertRole === ROLES.HQ
                          ? "ورود ستاد به‌صورت متمرکز انجام می‌شود."
                          : "راهنما: ابتدا محل و نقش را انتخاب کنید."}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                  <div className="text-xs text-slate-500 mb-2">
                    کاربران کارشناسی قابل ورود
                  </div>
                  {!canShowExpertUsers ? (
                    <div className="text-sm text-slate-500">
                      برای مشاهده حساب‌ها، مراحل انتخاب را تکمیل کنید.
                    </div>
                  ) : expertCandidates.length === 0 ? (
                    <div className="text-sm text-slate-500">
                      کاربری با این فیلترها یافت نشد.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {expertCandidates.map(renderUserCard)}
                    </div>
                  )}
                </div>
              </div>
            )}
            {tab === "all" && (
              <div className="space-y-4 fade-in">
                <div id="all-users-top" className="h-px" />
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 leading-6">
                  نمایش کامل کاربران بر اساس استان، منطقه و بخش. از هر کارت
                  می‌توانید مستقیم وارد شوید.
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { k: "استان", v: String(allLocationStats.provinces) },
                    { k: "منطقه", v: String(allLocationStats.regions) },
                    { k: "بخش/مدرسه", v: String(allLocationStats.schools) },
                    { k: "کل کاربران", v: String(allLocationStats.users) },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                    >
                      <div className="text-[11px] text-slate-500">{item.k}</div>
                      <div className="text-sm font-bold text-slate-800 mt-1">
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>
                {allUsersByLocation.length > 0 && (
                  <div className="sticky top-2 z-10 rounded-xl border border-slate-200 bg-white/95 backdrop-blur px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="text-[11px] font-semibold text-slate-600">
                        پرش سریع بین استان‌ها
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={closeAllAccordions}
                          className="focus-ring rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:border-slate-400 transition-colors"
                        >
                          بستن همه
                        </button>
                        <button
                          onClick={openFirstAccordion}
                          className="focus-ring rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                        >
                          باز کردن
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {allUsersByLocation.map((item) => (
                        <button
                          key={item.province}
                          onClick={() => scrollToProvince(item.province)}
                          className={`focus-ring whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${openProvince === item.province ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300 text-slate-600 hover:text-slate-900 hover:border-slate-400"}`}
                        >
                          {`${item.province} (${item.totalUsers})`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {allUsersByLocation.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500 text-center">
                    کاربری برای نمایش وجود ندارد.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {allUsersByLocation.map((provinceGroup) => {
                      const isProvinceOpen =
                        openProvince === provinceGroup.province;
                      return (
                        <div
                          key={provinceGroup.province}
                          ref={(node) => {
                            if (node)
                              provinceRefs.current[provinceGroup.province] =
                                node;
                          }}
                          className="rounded-xl border border-slate-200 bg-white p-3 md:p-4"
                        >
                          <button
                            onClick={() =>
                              openProvinceSection(
                                isProvinceOpen ? "" : provinceGroup.province,
                              )
                            }
                            className="focus-ring w-full flex flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1 text-right"
                            aria-expanded={isProvinceOpen}
                          >
                            <div className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                              <span className="material-symbols-outlined text-base text-slate-600">
                                location_on
                              </span>
                              {`استان: ${provinceGroup.province}`}
                            </div>
                            <div className="inline-flex items-center gap-1.5">
                              <span className="text-xs text-slate-500">
                                {`${provinceGroup.totalUsers} کاربر`}
                              </span>
                              <span className="material-symbols-outlined text-base text-slate-500">
                                {isProvinceOpen ? "expand_less" : "expand_more"}
                              </span>
                            </div>
                          </button>
                          <div
                            className={`overflow-hidden transition-all duration-300 ease-in-out ${isProvinceOpen ? "max-h-[240rem] opacity-100 mt-2" : "max-h-0 opacity-0 mt-0"}`}
                          >
                            <div className="space-y-3 pb-1">
                              {provinceGroup.regions.map((regionGroup) => {
                                const isRegionOpen =
                                  openRegions[provinceGroup.province] ===
                                  regionGroup.region;
                                return (
                                  <div
                                    key={`${provinceGroup.province}-${regionGroup.region}`}
                                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                                  >
                                    <button
                                      onClick={() =>
                                        toggleRegionSection(
                                          provinceGroup.province,
                                          regionGroup.region,
                                        )
                                      }
                                      className="focus-ring w-full flex flex-wrap items-center justify-between gap-2 rounded-md px-1 py-1 text-right"
                                      aria-expanded={isRegionOpen}
                                    >
                                      <div className="inline-flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-800">
                                        <span className="material-symbols-outlined text-base text-slate-500">
                                          pin_drop
                                        </span>
                                        {`منطقه: ${regionGroup.region}`}
                                      </div>
                                      <div className="inline-flex items-center gap-1.5">
                                        <span className="text-xs text-slate-500">
                                          {`${regionGroup.totalUsers} کاربر`}
                                        </span>
                                        <span className="material-symbols-outlined text-base text-slate-500">
                                          {isRegionOpen
                                            ? "expand_less"
                                            : "expand_more"}
                                        </span>
                                      </div>
                                    </button>
                                    <div
                                      className={`overflow-hidden transition-all duration-300 ease-in-out ${isRegionOpen ? "max-h-[220rem] opacity-100 mt-2" : "max-h-0 opacity-0 mt-0"}`}
                                    >
                                      <div className="space-y-3 pb-1">
                                        {regionGroup.schools.map(
                                          (schoolGroup) => (
                                            <div
                                              key={`${provinceGroup.province}-${regionGroup.region}-${schoolGroup.school}`}
                                              className="space-y-2"
                                            >
                                              <div className="text-xs font-semibold text-slate-600">
                                                {`بخش/مدرسه: ${schoolGroup.school} (${schoolGroup.users.length} کاربر)`}
                                              </div>
                                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {schoolGroup.users.map((user) =>
                                                  renderUserCard(user, false),
                                                )}
                                              </div>
                                            </div>
                                          ),
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex justify-center pt-1">
                      <Btn
                        size="sm"
                        variant="secondary"
                        icon="north"
                        onClick={() => {
                          const top = document.getElementById("all-users-top");
                          if (top)
                            top.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                        }}
                      >
                        بازگشت به بالا
                      </Btn>
                    </div>
                  </div>
                )}
              </div>
            )}
            {tab === "quick" && (
              <div className="space-y-4 fade-in">
                <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-slate-50 px-4 py-3">
                  <div className="text-sm font-bold text-slate-900">
                    ورود یک‌کلیکی بر اساس نقش
                  </div>
                  <div className="text-xs text-slate-500 mt-1 leading-6">
                    هر کارت به‌صورت مستقیم شما را با یک حساب نمونه از همان نقش وارد
                    سامانه می‌کند.
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {quickRoles.map((r, index) => {
                    const m = roleMeta[r];
                    const sample = users.find((u) => u.role === r);
                    const theme = quickRoleThemes[r] || quickRoleThemes[ROLES.STUDENT];
                    return (
                      <button
                        key={r}
                        onClick={() => Actions.loginAsRole(r)}
                        className={`focus-ring text-right relative overflow-hidden rounded-2xl border border-slate-200 p-4 bg-gradient-to-br ${theme.surface} transition-all duration-200 hover:-translate-y-1 hover:shadow-lg`}
                        style={{ animationDelay: `${index * 45}ms` }}
                      >
                        <div
                          className={`absolute left-0 right-0 top-0 h-1 bg-gradient-to-r opacity-90 ${theme.grad}`}
                        />
                        <div className="absolute -left-8 -bottom-8 w-24 h-24 rounded-full bg-white/60 blur-2xl" />
                        <div className="relative flex items-start justify-between gap-3">
                          <div
                            className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${theme.grad} shadow-sm flex items-center justify-center text-white`}
                          >
                            <span className="material-symbols-outlined text-[1.1rem]">
                              {m.icon}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${theme.soft}`}
                          >
                            ورود فوری
                          </span>
                        </div>
                        <div className="relative mt-4">
                          <div className="text-sm font-extrabold text-slate-900">
                            {m.label}
                          </div>
                          <div className="text-xs text-slate-500 mt-1 leading-6 min-h-[2.9rem]">
                            {sample
                              ? `حساب نمونه: ${sample.name}`
                              : "حساب نمونه‌ای برای این نقش موجود نیست"}
                          </div>
                        </div>
                        <div className="relative mt-3 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-slate-500">
                            {sample
                              ? sample.school || sample.province || "بدون محل"
                              : "بدون داده"}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                            ورود
                            <span className="material-symbols-outlined text-sm">
                              arrow_back
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <p className="text-center text-xs text-slate-400 mt-5 md:mt-6">
            {INTERNSHIP_MINISTRY_PLATFORM_FOOTER_FA}
          </p>
        </div>
      </div>
    </div>
  );
}
