// ===================== PERSIAN DATE PICKER =====================

function toPersianDigits(value) {
  var persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  return String(value == null ? "" : value).replace(/[0-9]/g, function (d) {
    return persianDigits[parseInt(d, 10)] || d;
  });
}

function PersianDatePicker({
  label,
  name,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = "انتخاب تاریخ",
  required,
  error,
  disabled,
  className = "",
  inputClassName = "",
  hint,
  openDirection = "down",
}) {
  var pickerRef = React.useRef(null);
  var triggerRef = React.useRef(null);
  var panelRef = React.useRef(null);
  var [isOpen, setIsOpen] = React.useState(false);
  var [viewMode, setViewMode] = React.useState("days");
  var [yearInput, setYearInput] = React.useState("");
  var [panelStyle, setPanelStyle] = React.useState(null);

  var controlBase =
    "focus-ring w-full px-3 py-2.5 text-sm rounded-2xl border transition-all duration-200 text-right tabular-nums " +
    (error
      ? "border-red-300 bg-red-50/70 text-red-900"
      : isOpen
        ? "border-violet-400 bg-white text-slate-800 shadow-[0_0_0_4px_rgba(139,92,246,0.14)]"
        : "border-slate-200 bg-white text-slate-800 hover:border-violet-200") +
    " " +
    (disabled
      ? "bg-slate-100 text-slate-500 cursor-not-allowed"
      : "cursor-pointer");

  var persianMonths = [
    "فروردین",
    "اردیبهشت",
    "خرداد",
    "تیر",
    "مرداد",
    "شهریور",
    "مهر",
    "آبان",
    "آذر",
    "دی",
    "بهمن",
    "اسفند",
  ];
  var persianWeekDays = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

  function gregorianToJalali(gy, gm, gd) {
    var g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    var gy2 = gm > 2 ? gy + 1 : gy;
    var days =
      355666 +
      365 * gy +
      Math.floor((gy2 + 3) / 4) -
      Math.floor((gy2 + 99) / 100) +
      Math.floor((gy2 + 399) / 400) +
      gd +
      g_d_m[gm - 1];
    var jy = -1595 + 33 * Math.floor(days / 12053);
    days = days % 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    var jm;
    var jd;
    if (days < 186) {
      jm = 1 + Math.floor(days / 31);
      jd = 1 + (days % 31);
    } else {
      jm = 7 + Math.floor((days - 186) / 30);
      jd = 1 + ((days - 186) % 30);
    }
    return { year: jy, month: jm, day: jd };
  }

  function jalaliToGregorian(jy, jm, jd) {
    jy += 1595;
    var days =
      -355668 +
      365 * jy +
      Math.floor(jy / 33) * 8 +
      Math.floor(((jy % 33) + 3) / 4) +
      jd +
      (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
    var gy = 400 * Math.floor(days / 146097);
    days %= 146097;
    if (days > 36524) {
      gy += 100 * Math.floor(--days / 36524);
      days %= 36524;
      if (days >= 365) days++;
    }
    gy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      gy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    var gd = days + 1;
    var leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
    var sal_a = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    var gm;
    for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) gd -= sal_a[gm];
    return { year: gy, month: gm, day: gd };
  }

  function isValidJalaliDateString(dateStr) {
    return /^\d{4}\/\d{2}\/\d{2}$/.test(String(dateStr || "").trim());
  }

  function parseJalaliDate(dateStr) {
    if (!isValidJalaliDateString(dateStr)) return null;
    var parts = String(dateStr).trim().split("/").map(Number);
    return { year: parts[0], month: parts[1], day: parts[2] };
  }

  function formatJalaliDate(dateObj) {
    if (!dateObj) return "";
    return (
      dateObj.year +
      "/" +
      String(dateObj.month).padStart(2, "0") +
      "/" +
      String(dateObj.day).padStart(2, "0")
    );
  }

  function compareJalaliDateObjects(a, b) {
    if (!a || !b) return 0;
    if (a.year !== b.year) return a.year - b.year;
    if (a.month !== b.month) return a.month - b.month;
    return a.day - b.day;
  }

  function getTodayJalali() {
    var today = new Date();
    return gregorianToJalali(
      today.getFullYear(),
      today.getMonth() + 1,
      today.getDate(),
    );
  }

  function getDaysInMonth(year, month) {
    if (month <= 6) return 31;
    if (month <= 11) return 30;
    var mod = year % 33;
    return [1, 5, 9, 13, 17, 22, 26, 30].indexOf(mod) >= 0 ? 30 : 29;
  }

  function getFirstDayOfMonth(year, month) {
    var greg = jalaliToGregorian(year, month, 1);
    var date = new Date(greg.year, greg.month - 1, greg.day);
    return (date.getDay() + 1) % 7;
  }

  var selectedJalali = React.useMemo(
    function () {
      return parseJalaliDate(value);
    },
    [value],
  );
  var minDateJalali = React.useMemo(
    function () {
      return parseJalaliDate(minDate);
    },
    [minDate],
  );
  var maxDateJalali = React.useMemo(
    function () {
      return parseJalaliDate(maxDate);
    },
    [maxDate],
  );

  var [currentMonth, setCurrentMonth] = React.useState(function () {
    return selectedJalali || getTodayJalali();
  });

  React.useEffect(
    function () {
      if (selectedJalali) {
        setCurrentMonth(selectedJalali);
      }
    },
    [
      selectedJalali ? selectedJalali.year : "",
      selectedJalali ? selectedJalali.month : "",
      selectedJalali ? selectedJalali.day : "",
    ],
  );

  React.useEffect(function () {
    function handleClickOutside(event) {
      if (!pickerRef.current) return;
      var clickedInsideTrigger = pickerRef.current.contains(event.target);
      var clickedInsidePanel =
        panelRef.current && panelRef.current.contains(event.target);
      if (!clickedInsideTrigger && !clickedInsidePanel) {
        setIsOpen(false);
        setViewMode("days");
        setYearInput("");
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setViewMode("days");
        setYearInput("");
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return function () {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  React.useEffect(
    function () {
      if (!isOpen) {
        setPanelStyle(null);
        return;
      }

      var rafId = 0;
      var cancelled = false;

      function updatePanelPosition() {
        var triggerEl = triggerRef.current || pickerRef.current;
        if (!triggerEl || cancelled) return;
        var triggerRect = triggerEl.getBoundingClientRect();
        var viewportWidth =
          window.innerWidth || document.documentElement.clientWidth || 0;
        var viewportHeight =
          window.innerHeight || document.documentElement.clientHeight || 0;
        var margin = 12;
        var gap = 8;
        var panelWidth = Math.min(
          Math.max(triggerRect.width, 288),
          Math.max(margin * 2, Math.min(viewportWidth - margin * 2, 340)),
        );

        // RTL-friendly: align panel end with trigger end, then clamp to viewport.
        var preferredLeft = triggerRect.right - panelWidth;
        var left = Math.max(
          margin,
          Math.min(preferredLeft, viewportWidth - panelWidth - margin),
        );

        var measuredHeight = panelRef.current
          ? panelRef.current.getBoundingClientRect().height
          : 0;
        var estimatedHeight = measuredHeight > 0 ? measuredHeight : 360;
        var availableBelow = Math.max(
          0,
          viewportHeight - triggerRect.bottom - gap - margin,
        );
        var availableAbove = Math.max(0, triggerRect.top - gap - margin);
        var preferAbove =
          openDirection === "up" ||
          (availableBelow < Math.min(estimatedHeight, 280) &&
            availableAbove > availableBelow);

        var maxPanelHeight = preferAbove
          ? Math.max(240, availableAbove)
          : Math.max(240, availableBelow);
        maxPanelHeight = Math.min(maxPanelHeight, viewportHeight - margin * 2);

        var top;
        if (preferAbove) {
          var heightForAbove = Math.min(estimatedHeight, maxPanelHeight);
          top = triggerRect.top - gap - heightForAbove;
          if (top < margin) top = margin;
        } else {
          top = triggerRect.bottom + gap;
          if (
            top + Math.min(estimatedHeight, maxPanelHeight) >
            viewportHeight - margin
          ) {
            top = Math.max(
              margin,
              viewportHeight -
                margin -
                Math.min(estimatedHeight, maxPanelHeight),
            );
          }
        }

        setPanelStyle({
          position: "fixed",
          top: Math.round(top),
          left: Math.round(left),
          width: Math.round(panelWidth),
          maxWidth: "calc(100vw - 24px)",
          maxHeight: Math.round(maxPanelHeight),
          overflowY: "auto",
          zIndex: 60050,
        });
      }

      // First paint with estimate, then remeasure after panel mounts.
      updatePanelPosition();
      rafId = window.requestAnimationFrame(function () {
        updatePanelPosition();
        rafId = window.requestAnimationFrame(updatePanelPosition);
      });

      window.addEventListener("resize", updatePanelPosition);
      window.addEventListener("scroll", updatePanelPosition, true);

      return function () {
        cancelled = true;
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", updatePanelPosition);
        window.removeEventListener("scroll", updatePanelPosition, true);
      };
    },
    [isOpen, openDirection, currentMonth.year, currentMonth.month, viewMode, yearInput],
  );

  function buildCalendar() {
    var daysInMonth = getDaysInMonth(currentMonth.year, currentMonth.month);
    var firstDay = getFirstDayOfMonth(currentMonth.year, currentMonth.month);
    var weeks = [];
    var week = Array(firstDay).fill(null);

    for (var day = 1; day <= daysInMonth; day++) {
      week.push(day);
      if (week.length === 7) {
        weeks.push(week);
        week = [];
      }
    }

    if (week.length) {
      while (week.length < 7) week.push(null);
      weeks.push(week);
    }

    return weeks;
  }

  function isDateOutOfRange(dateObj) {
    if (!dateObj) return false;
    if (minDateJalali && compareJalaliDateObjects(dateObj, minDateJalali) < 0)
      return true;
    if (maxDateJalali && compareJalaliDateObjects(dateObj, maxDateJalali) > 0)
      return true;
    return false;
  }

  function selectDay(day) {
    if (!day || disabled) return;
    var nextDate = {
      year: currentMonth.year,
      month: currentMonth.month,
      day: day,
    };
    if (isDateOutOfRange(nextDate)) return;
    var nextValue = formatJalaliDate(nextDate);
    onChange && onChange(nextValue);
    setIsOpen(false);
    setViewMode("days");
  }

  function changeMonth(delta) {
    var nextMonth = currentMonth.month + delta;
    var nextYear = currentMonth.year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setCurrentMonth({ year: nextYear, month: nextMonth, day: 1 });
  }

  function selectMonth(monthIndex) {
    setCurrentMonth({ year: currentMonth.year, month: monthIndex + 1, day: 1 });
    setViewMode("days");
  }

  function selectYear(year) {
    var numYear = Number(year);
    if (numYear >= 1300 && numYear <= 1500) {
      setCurrentMonth({ year: numYear, month: currentMonth.month, day: 1 });
      setViewMode("days");
      setYearInput("");
    }
  }

  function confirmYearInput() {
    selectYear(yearInput);
  }

  function goToToday() {
    var todayDate = getTodayJalali();
    setCurrentMonth(todayDate);
    setViewMode("days");
  }

  var weeks = buildCalendar();
  var today = getTodayJalali();
  var yearRange = [];
  for (var y = currentMonth.year - 6; y <= currentMonth.year + 6; y++)
    yearRange.push(y);

  var displayValue = value ? toPersianDigits(value) : "";
  var displayPlaceholder = toPersianDigits(placeholder);

  var pickerPanelNode = isOpen ? (
    <div
      ref={panelRef}
      data-persian-datepicker-panel=""
      style={
        panelStyle || {
          position: "fixed",
          top: -9999,
          left: -9999,
          width: 320,
          visibility: "hidden",
          pointerEvents: "none",
          zIndex: 60050,
        }
      }
      className="rounded-3xl border border-violet-100 bg-white shadow-[0_24px_60px_rgba(76,29,149,0.18)]"
      role="dialog"
      aria-label="تقویم شمسی"
    >
            <div className="bg-gradient-to-l from-violet-600 via-violet-500 to-indigo-500 px-3 py-3 sm:px-4 sm:py-4 text-white">
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={function () {
                    changeMonth(-1);
                  }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
                  aria-label="ماه قبل"
                >
                  <span className="material-symbols-outlined text-lg leading-none">chevron_right</span>
                </button>
                <div className="flex min-w-0 items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={function () {
                      setViewMode(viewMode === "months" ? "days" : "months");
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-sm font-bold text-white/95 transition hover:bg-white/15 whitespace-nowrap"
                  >
                    {persianMonths[currentMonth.month - 1]}
                  </button>
                  <button
                    type="button"
                    onClick={function () {
                      setViewMode(viewMode === "years" ? "days" : "years");
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-sm font-bold tabular-nums text-white/95 transition hover:bg-white/15 whitespace-nowrap"
                  >
                    {toPersianDigits(currentMonth.year)}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={function () {
                    changeMonth(1);
                  }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
                  aria-label="ماه بعد"
                >
                  <span className="material-symbols-outlined text-lg leading-none">chevron_left</span>
                </button>
              </div>
              <button
                type="button"
                onClick={goToToday}
                className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                <span className="material-symbols-outlined text-[16px] leading-none">today</span>
                برو به امروز
              </button>
            </div>
            <div className="p-3 sm:p-4">
            {viewMode === "days" && (
              <>
                <div className="mb-2 grid grid-cols-7 gap-1 rounded-2xl bg-violet-50/80 px-1 py-1 text-center text-[11px] sm:text-xs font-bold text-violet-700">
                  {persianWeekDays.map(function (day, idx) {
                    return (
                      <div
                        key={day}
                        className={"py-2 " + (idx === 6 ? "text-rose-500" : "")}
                      >
                        {day}
                      </div>
                    );
                  })}
                </div>
                <div className="grid gap-1">
                  {weeks.map(function (week, weekIndex) {
                    return (
                      <div
                        key={"week-" + weekIndex}
                        className="grid grid-cols-7 gap-1"
                      >
                        {week.map(function (day, dayIndex) {
                          var dayDate = day
                            ? {
                                year: currentMonth.year,
                                month: currentMonth.month,
                                day: day,
                              }
                            : null;
                          var isSelected =
                            !!selectedJalali &&
                            day === selectedJalali.day &&
                            currentMonth.month === selectedJalali.month &&
                            currentMonth.year === selectedJalali.year;
                          var isToday =
                            day === today.day &&
                            currentMonth.month === today.month &&
                            currentMonth.year === today.year;
                          var isOutOfRange = !!dayDate && isDateOutOfRange(dayDate);
                          return (
                            <button
                              key={"day-" + weekIndex + "-" + dayIndex}
                              type="button"
                              disabled={!day || isOutOfRange}
                              onClick={function () {
                                selectDay(day);
                              }}
                              className={
                                "h-9 sm:h-10 rounded-xl text-xs sm:text-sm font-semibold tabular-nums transition " +
                                (!day
                                  ? "cursor-default opacity-0"
                                  : isOutOfRange
                                    ? "cursor-not-allowed bg-slate-50 text-slate-300"
                                  : isSelected
                                    ? "bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-200"
                                    : isToday
                                      ? "bg-violet-50 text-violet-700 ring-2 ring-violet-200 hover:bg-violet-100"
                                      : dayIndex === 6
                                        ? "text-rose-500 hover:bg-rose-50"
                                        : "text-slate-700 hover:bg-violet-50")
                              }
                            >
                              {day ? toPersianDigits(day) : ""}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {viewMode === "months" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {persianMonths.map(function (month, index) {
                  var isActive = currentMonth.month === index + 1;
                  return (
                    <button
                      key={month}
                      type="button"
                      onClick={function () {
                        selectMonth(index);
                      }}
                      className={
                        "rounded-xl px-3 py-3 text-xs sm:text-sm font-semibold transition " +
                        (isActive
                          ? "bg-violet-600 text-white shadow-sm"
                          : "bg-violet-50/70 text-slate-700 hover:bg-violet-100")
                      }
                    >
                      {month}
                    </button>
                  );
                })}
              </div>
            )}
            {viewMode === "years" && (
              <>
                <div className="mb-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1300"
                    max="1500"
                    value={yearInput}
                    onChange={function (e) {
                      setYearInput(e.target.value);
                    }}
                    onKeyDown={function (e) {
                      if (e.key === "Enter") confirmYearInput();
                    }}
                    placeholder="سال دلخواه"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-violet-400"
                  />
                  <button
                    type="button"
                    onClick={confirmYearInput}
                    className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
                  >
                    ثبت
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {yearRange.map(function (year) {
                    var isActive = currentMonth.year === year;
                    return (
                      <button
                        key={year}
                        type="button"
                        onClick={function () {
                          selectYear(year);
                        }}
                        className={
                          "rounded-xl px-3 py-3 text-xs sm:text-sm font-semibold tabular-nums transition " +
                          (isActive
                            ? "bg-violet-600 text-white shadow-sm"
                            : "bg-violet-50/70 text-slate-700 hover:bg-violet-100")
                        }
                      >
                        {toPersianDigits(year)}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            </div>
          </div>
  ) : null;

  var pickerPanel =
    pickerPanelNode &&
    typeof document !== "undefined" &&
    typeof ReactDOM !== "undefined" &&
    ReactDOM.createPortal
      ? ReactDOM.createPortal(pickerPanelNode, document.body)
      : pickerPanelNode;

  return (
    <div
      className={"flex flex-col gap-1.5 min-w-0 " + className}
      ref={pickerRef}
    >
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <button
        type="button"
        id={name}
        ref={triggerRef}
        disabled={disabled}
        onClick={function () {
          if (disabled) return;
          setIsOpen(!isOpen);
          setViewMode("days");
        }}
        className={controlBase + " " + inputClassName}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-describedby={error ? name + "-error" : undefined}
        aria-required={required}
      >
        <div className="flex items-center justify-between gap-3">
          <span
            className={
              "min-w-0 truncate " +
              (value ? "text-slate-800" : "text-slate-400")
            }
          >
            {displayValue || displayPlaceholder}
          </span>
          <span
            className={
              "material-symbols-outlined text-[20px] leading-none shrink-0 " +
              (isOpen ? "text-violet-500" : "text-slate-400")
            }
          >
            calendar_month
          </span>
        </div>
      </button>
      {pickerPanel}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p
          id={name + "-error"}
          className="text-xs text-red-600 inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-sm">error</span>
          {error}
        </p>
      )}
    </div>
  );
}
