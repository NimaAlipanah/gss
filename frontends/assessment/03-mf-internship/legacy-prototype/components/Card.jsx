// ===================== CARD =====================

function decodeUnicodeEscapes(input) {
  if (typeof input !== "string") return input;
  return input.replace(/\\u([0-9a-fA-F]{4})/g, function (_m, hex) {
    return String.fromCharCode(parseInt(hex, 16));
  });
}

function dashboardFaText(value) {
  if (value == null || value === "") return value;
  if (typeof Formatters !== "undefined" && Formatters.formatDigits) {
    return Formatters.formatDigits(value);
  }
  return value;
}

function Card({
  children,
  className = "",
  title,
  subtitle,
  actions,
  padding = true,
  state = "default",
  stateTitle,
  stateMessage,
  stateAction,
}) {
  var stateMeta = {
    loading: {
      icon: "hourglass_top",
      title: "در حال بارگذاری",
      message: "لطفا کمی صبر کنید...",
      color: "text-blue-600",
      bg: "from-blue-50 to-white",
    },
    empty: {
      icon: "inbox",
      title: "داده‌ای وجود ندارد",
      message: "هنوز موردی برای نمایش ثبت نشده است.",
      color: "text-slate-500",
      bg: "from-slate-50 to-white",
    },
    error: {
      icon: "error",
      title: "خطا در دریافت اطلاعات",
      message: "دریافت داده با مشکل مواجه شد.",
      color: "text-red-600",
      bg: "from-red-50 to-white",
    },
    success: {
      icon: "check_circle",
      title: "انجام شد",
      message: "عملیات با موفقیت انجام شد.",
      color: "text-green-600",
      bg: "from-green-50 to-white",
    },
  };
  var hasStateView = state && state !== "default" && stateMeta[state];
  var activeState = hasStateView ? stateMeta[state] : null;
  var safeTitle = decodeUnicodeEscapes(title);
  var safeSubtitle = decodeUnicodeEscapes(subtitle);
  var safeStateTitle = decodeUnicodeEscapes(stateTitle);
  var safeStateMessage = decodeUnicodeEscapes(stateMessage);

  return (
    <section className={`card card-hover dashboard-card-shell ${className}`}>
      {(title || actions) && (
        <div className="dashboard-card-head flex items-center justify-between gap-3 flex-wrap px-4 md:px-5 py-3 border-b border-[var(--border)]">
          <div className="min-w-0">
            {title && (
              <h3 className="font-bold text-slate-900 text-sm md:text-[0.95rem] truncate">
                {safeTitle}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 leading-5">
                {safeSubtitle}
              </p>
            )}
          </div>
          {actions}
        </div>
      )}
      <div className={padding ? "p-4 md:p-5" : ""}>
        {hasStateView ? (
          <div
            className={`dashboard-card-state rounded-xl border border-dashed border-[var(--border)] bg-gradient-to-b ${activeState.bg} px-4 py-6 text-center`}
          >
            <div
              className={`mx-auto w-11 h-11 rounded-2xl bg-white border border-[var(--border)] flex items-center justify-center ${activeState.color}`}
            >
              <span className="material-symbols-outlined text-[1.35rem]">
                {activeState.icon}
              </span>
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-800">
              {safeStateTitle || activeState.title}
            </div>
            <div className="mt-1 text-xs text-slate-500 leading-6">
              {safeStateMessage || activeState.message}
            </div>
            {stateAction && (
              <div className="mt-3 flex justify-center">{stateAction}</div>
            )}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

// ===================== STAT CARD =====================

function StatCard({ label, value, icon, trend, change, color = "blue", hint }) {
  const colors = {
    blue: {
      icon: "text-blue-700 bg-blue-100 border-blue-300",
      surface: "from-blue-50/80 to-white",
      orb: "rgba(59,130,246,0.09)",
      border: "rgba(59,130,246,0.33)",
    },
    green: {
      icon: "text-green-700 bg-green-100 border-green-300",
      surface: "from-green-50/80 to-white",
      orb: "rgba(34,197,94,0.09)",
      border: "rgba(34,197,94,0.33)",
    },
    purple: {
      icon: "text-purple-700 bg-purple-100 border-purple-300",
      surface: "from-purple-50/80 to-white",
      orb: "rgba(168,85,247,0.09)",
      border: "rgba(168,85,247,0.33)",
    },
    amber: {
      icon: "text-amber-700 bg-amber-100 border-amber-300",
      surface: "from-amber-50/80 to-white",
      orb: "rgba(245,158,11,0.1)",
      border: "rgba(245,158,11,0.35)",
    },
    red: {
      icon: "text-red-700 bg-red-100 border-red-300",
      surface: "from-red-50/80 to-white",
      orb: "rgba(239,68,68,0.09)",
      border: "rgba(239,68,68,0.33)",
    },
    teal: {
      icon: "text-teal-700 bg-teal-100 border-teal-300",
      surface: "from-teal-50/80 to-white",
      orb: "rgba(20,184,166,0.09)",
      border: "rgba(20,184,166,0.33)",
    },
  };
  const tone = colors[color] || colors.blue;
  const trendTone = {
    up: {
      icon: "trending_up",
      chip: "text-emerald-700 bg-emerald-50 border-emerald-200",
      label: "صعودی",
    },
    down: {
      icon: "trending_down",
      chip: "text-red-700 bg-red-50 border-red-200",
      label: "نزولی",
    },
    neutral: {
      icon: "trending_flat",
      chip: "text-slate-600 bg-slate-100 border-slate-200",
      label: "پایدار",
    },
  };
  const user = useStore(function (s) {
    return s.currentUser;
  });
  const activeRoute =
    useStore(function (s) {
      return s.activeRoute;
    }) || "dashboard";
  const enableVisitHighlight = activeRoute === "dashboard";
  const userId = user && user.id ? user.id : "guest";
  const routeKey = userId + "::" + activeRoute;
  const cardKey = routeKey + "::" + label;

  const [smartState, setSmartState] = React.useState({
    routeVisits: 0,
    delta: null,
    highlightDelta: null,
  });

  function readStatState() {
    var uiState = Store.get().uiState || {};
    var statCards = uiState.statCards || {};
    return {
      visitCounts: statCards.visitCounts || {},
      visitLocks: statCards.visitLocks || {},
      prevValues: statCards.prevValues || {},
      highlights: statCards.highlights || {},
    };
  }

  function writeStatState(state) {
    var nextUiState = Object.assign({}, Store.get().uiState || {}, {
      statCards: {
        visitCounts: state.visitCounts || {},
        visitLocks: state.visitLocks || {},
        prevValues: state.prevValues || {},
        highlights: state.highlights || {},
      },
    });
    Store.update(function () {
      return { uiState: nextUiState };
    });
    Store.persist("uiState", "update", nextUiState);
  }

  function normalizeDigits(input) {
    return String(input || "")
      .replace(/[۰-۹]/g, function (d) {
        return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));
      })
      .replace(/[٬,]/g, "");
  }

  function extractNumber(input) {
    if (typeof input === "number" && Number.isFinite(input)) return input;
    var normalized = normalizeDigits(input);
    var m = normalized.match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : NaN;
  }

  React.useEffect(
    function () {
      if (!enableVisitHighlight) {
        setSmartState(function (prev) {
          return Object.assign({}, prev, { routeVisits: 0 });
        });
        return;
      }
      try {
        var now = Date.now();
        var statState = readStatState();
        var visitCounts = statState.visitCounts;
        var visitLocks = statState.visitLocks;
        var lastLock = Number(visitLocks[routeKey]);
        var shouldCountNewVisit =
          !Number.isFinite(lastLock) || now - lastLock > 1200;
        if (shouldCountNewVisit) {
          visitCounts[routeKey] = (visitCounts[routeKey] || 0) + 1;
          visitLocks[routeKey] = now;
          writeStatState(statState);
        }
        setSmartState(function (prev) {
          return Object.assign({}, prev, {
            routeVisits: visitCounts[routeKey] || 1,
          });
        });
      } catch (e) {
        setSmartState(function (prev) {
          return Object.assign({}, prev, {
            routeVisits: prev.routeVisits || 1,
          });
        });
      }
    },
    [routeKey, enableVisitHighlight],
  );

  React.useEffect(
    function () {
      var currentValue = extractNumber(value);
      if (!Number.isFinite(currentValue)) {
        setSmartState(function (prev) {
          return Object.assign({}, prev, { delta: null, highlightDelta: null });
        });
        return;
      }
      try {
        var statState = readStatState();
        var visitCounts = statState.visitCounts;
        var routeVisits = smartState.routeVisits || visitCounts[routeKey] || 1;

        var prevValues = statState.prevValues;
        var prevValue = Number(prevValues[cardKey]);
        var hasPrev = Number.isFinite(prevValue);
        var delta = hasPrev ? currentValue - prevValue : null;
        prevValues[cardKey] = currentValue;

        var highlights = statState.highlights;
        var highlight = highlights[cardKey];
        if (enableVisitHighlight && Number.isFinite(delta) && delta > 0) {
          highlight = { delta: delta, startVisit: routeVisits };
          highlights[cardKey] = highlight;
        } else if (
          enableVisitHighlight &&
          highlight &&
          Number.isFinite(highlight.startVisit) &&
          routeVisits - highlight.startVisit >= 5
        ) {
          delete highlights[cardKey];
          highlight = null;
        } else if (!enableVisitHighlight) {
          highlight = null;
        }
        writeStatState(statState);

        setSmartState(function (prev) {
          return Object.assign({}, prev, {
            delta: Number.isFinite(delta) ? delta : null,
            highlightDelta:
              highlight && Number.isFinite(highlight.delta)
                ? highlight.delta
                : null,
          });
        });
      } catch (e) {
        setSmartState(function (prev) {
          return Object.assign({}, prev, { delta: null, highlightDelta: null });
        });
      }
    },
    [cardKey, routeKey, value, smartState.routeVisits, enableVisitHighlight],
  );

  var smartChangeText = null;
  var smartTrend = null;
  if (
    enableVisitHighlight &&
    Number.isFinite(smartState.highlightDelta) &&
    smartState.highlightDelta > 0
  ) {
    smartChangeText = "+" + smartState.highlightDelta + " مورد اضافه شد";
    smartTrend = "up";
  } else if (
    enableVisitHighlight &&
    Number.isFinite(smartState.delta) &&
    smartState.delta < 0
  ) {
    smartChangeText = "-" + Math.abs(smartState.delta) + " مورد کمتر شد";
    smartTrend = "down";
  } else if (
    enableVisitHighlight &&
    Number.isFinite(smartState.delta) &&
    smartState.delta > 0
  ) {
    smartChangeText = "+" + smartState.delta + " مورد اضافه شد";
    smartTrend = "up";
  }

  var changeText = change;
  if (changeText == null || changeText === "")
    changeText = smartChangeText || "تغییری ثبت نشده";
  var inferredTrend = trend || smartTrend;
  if (!inferredTrend) {
    var deltaFromText = extractNumber(changeText);
    inferredTrend = Number.isFinite(deltaFromText)
      ? deltaFromText < 0
        ? "down"
        : deltaFromText > 0
          ? "up"
          : "neutral"
      : "neutral";
  }
  if (!trendTone[inferredTrend]) inferredTrend = "neutral";
  var isNoChange = changeText === "تغییری ثبت نشده";
  var safeLabel = decodeUnicodeEscapes(label);
  var safeChangeText = dashboardFaText(decodeUnicodeEscapes(changeText));
  var safeHint = dashboardFaText(decodeUnicodeEscapes(hint));
  var safeValue =
    typeof Formatters !== "undefined" && Formatters.displayValue
      ? Formatters.displayValue(value)
      : dashboardFaText(value == null || value === "" ? "—" : value);

  return (
    <article
      className={`stat-card dashboard-stat-card relative overflow-hidden card card-hover p-3 md:p-3.5 dense-mobile bg-gradient-to-b ${tone.surface}`}
      style={{
        borderColor: tone.border,
        borderWidth: "1px",
        borderStyle: "solid",
      }}
    >
      <span
        className="dashboard-stat-rail pointer-events-none absolute inset-x-0 top-0 h-0.5"
        style={{ backgroundColor: tone.border, opacity: 0.65 }}
      />
      <span
        className="stat-card-orb pointer-events-none absolute -bottom-8 -right-8 w-24 h-24 rounded-full"
        style={{ backgroundColor: tone.orb, filter: "none", opacity: 0.92 }}
      />
      <div className="flex items-center justify-between gap-2 min-h-[42px]">
        <div className="dashboard-stat-label text-[0.76rem] text-slate-500 font-semibold leading-5">
          {safeLabel}
        </div>
        <div
          className={`stat-card-icon dashboard-stat-icon w-[2.85rem] h-[2.85rem] rounded-xl flex items-center justify-center border ${tone.icon}`}
        >
          <span className="material-symbols-outlined text-[1.58rem] leading-none">
            {icon || "insights"}
          </span>
        </div>
      </div>
      <div className="dashboard-stat-value mt-1 mb-0.5 text-[1.28rem] md:text-[1.4rem] leading-[1.08] font-extrabold text-slate-900">
        {safeValue}
      </div>
      <div className="flex items-center gap-2 min-h-[18px]">
        {!isNoChange && (
          <span
            className={`inline-flex items-center gap-1 border rounded-full px-2 py-0.5 text-[0.7rem] font-bold ${trendTone[inferredTrend].chip}`}
          >
            <span className="material-symbols-outlined text-[0.95rem] leading-none">
              {trendTone[inferredTrend].icon}
            </span>
            {safeChangeText}
          </span>
        )}
      </div>
      {safeHint && (
        <div className="mt-0.5 text-[10px] text-slate-500 leading-5 truncate">
          {safeHint}
        </div>
      )}
      {!safeHint && !isNoChange && (
        <div className="mt-0.5 text-[10px] text-slate-500 leading-5">
          {`وضعیت ${trendTone[inferredTrend].label}`}
        </div>
      )}
    </article>
  );
}

// ===================== DASHBOARD HERO =====================

function DashboardHero({
  eyebrow,
  title,
  subtitle,
  chips = [],
  accent,
  children,
  className = "",
}) {
  return (
    <section className={`dashboard-hero ${className}`}>
      <div className="dashboard-hero-grid">
        <div className="dashboard-hero-copy">
          {eyebrow && (
            <div className="dashboard-hero-eyebrow">{dashboardFaText(eyebrow)}</div>
          )}
          <h1 className="dashboard-hero-title">{dashboardFaText(title)}</h1>
          {subtitle && (
            <p className="dashboard-hero-subtitle">{dashboardFaText(subtitle)}</p>
          )}
          {chips.length > 0 && (
            <div className="dashboard-hero-chips">
              {chips.filter(Boolean).map(function (chip, index) {
                return (
                  <span key={index} className="dashboard-chip">
                    {dashboardFaText(chip)}
                  </span>
                );
              })}
            </div>
          )}
          {children}
        </div>
        {accent && (
          <div className="dashboard-hero-focus">
            <div className="dashboard-hero-focus-icon">
              <span className="material-symbols-outlined">
                {accent.icon || "insights"}
              </span>
            </div>
            <div className="dashboard-hero-focus-label">
              {dashboardFaText(accent.label)}
            </div>
            <div className="dashboard-hero-focus-value">
              {dashboardFaText(accent.value)}
            </div>
            {accent.hint && (
              <div className="dashboard-hero-focus-hint">
                {dashboardFaText(accent.hint)}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ===================== DASHBOARD QUICK ACTIONS =====================

function DashboardQuickActionGrid({ items, className = "" }) {
  return (
    <div className={`dashboard-quick-grid ${className}`}>
      {(items || []).map(function (item, index) {
        return (
          <DashboardQuickActionCard
            key={item.route || item.label || index}
            item={item}
            index={index}
          />
        );
      })}
    </div>
  );
}

function DashboardQuickActionCard({ item, index }) {
  var toneMap = {
    primary: {
      icon: "dashboard-quick-card-icon dashboard-quick-card-icon-primary",
      badge: "dashboard-action-badge dashboard-action-badge-primary",
      meta: "text-[var(--primary)]",
    },
    warning: {
      icon: "dashboard-quick-card-icon dashboard-quick-card-icon-warning",
      badge: "dashboard-action-badge dashboard-action-badge-warning",
      meta: "text-amber-700",
    },
    success: {
      icon: "dashboard-quick-card-icon dashboard-quick-card-icon-success",
      badge: "dashboard-action-badge dashboard-action-badge-success",
      meta: "text-emerald-700",
    },
    info: {
      icon: "dashboard-quick-card-icon dashboard-quick-card-icon-info",
      badge: "dashboard-action-badge dashboard-action-badge-info",
      meta: "text-sky-700",
    },
    danger: {
      icon: "dashboard-quick-card-icon dashboard-quick-card-icon-danger",
      badge: "dashboard-action-badge dashboard-action-badge-danger",
      meta: "text-rose-700",
    },
  };
  var tone = toneMap[item.tone] || toneMap.primary;
  var badgeValue = Number(item.badge);
  var showBadge = Number.isFinite(badgeValue) && badgeValue > 0;

  return (
    <button
      type="button"
      onClick={item.onClick}
      disabled={!!item.disabled}
      title={item.launchDisabled ? "به‌زودی — در فاز بعدی فعال می‌شود" : undefined}
      className={`focus-ring dashboard-quick-card text-right${item.launchDisabled ? " opacity-45" : ""}`}
      style={{ "--delay": String(index * 45) + "ms" }}
    >
      <div className="dashboard-quick-card-top">
        <div className={tone.icon}>
          <span className="material-symbols-outlined text-[1.3rem] leading-none">
            {item.icon || "bolt"}
          </span>
        </div>
        {showBadge && (
          <span className={tone.badge}>{dashboardFaText(badgeValue)}</span>
        )}
      </div>
      <div className="dashboard-quick-card-title">
        {dashboardFaText(item.label)}
      </div>
      {item.description && (
        <div className="dashboard-quick-card-description">
          {dashboardFaText(item.description)}
        </div>
      )}
      {(item.meta || item.cta) && (
        <div className="dashboard-quick-card-footer">
          {item.meta && (
            <span className={`text-[11px] font-semibold ${tone.meta}`}>
              {dashboardFaText(item.meta)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            {dashboardFaText(item.cta || "ورود")}
            <span className="material-symbols-outlined text-sm leading-none">
              arrow_back
            </span>
          </span>
        </div>
      )}
    </button>
  );
}

// ===================== DASHBOARD INFO LIST =====================

function DashboardInfoList({ items, className = "" }) {
  var toneClassMap = {
    primary: "dashboard-info-icon dashboard-info-icon-primary",
    warning: "dashboard-info-icon dashboard-info-icon-warning",
    success: "dashboard-info-icon dashboard-info-icon-success",
    info: "dashboard-info-icon dashboard-info-icon-info",
    danger: "dashboard-info-icon dashboard-info-icon-danger",
    neutral: "dashboard-info-icon dashboard-info-icon-neutral",
  };

  return (
    <div className={`dashboard-info-list ${className}`}>
      {(items || []).map(function (item, index) {
        return (
          <div
            key={item.label || item.value || index}
            className="dashboard-info-item"
          >
            <div className={toneClassMap[item.tone] || toneClassMap.primary}>
              <span className="material-symbols-outlined text-[1.05rem] leading-none">
                {item.icon || "radio_button_checked"}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="dashboard-info-label">
                {dashboardFaText(item.label)}
              </div>
              <div className="dashboard-info-value">
                {dashboardFaText(item.value)}
              </div>
              {item.hint && (
                <div className="dashboard-info-hint">
                  {dashboardFaText(item.hint)}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
