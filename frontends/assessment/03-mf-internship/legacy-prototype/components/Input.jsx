// ===================== INPUT =====================

function Input({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  required,
  error,
  disabled,
  maxLength,
  className = "",
  persianDigits = false,
  inputMode,
}) {
  const usesPersianDigits =
    persianDigits ||
    type === "tel" ||
    type === "number" ||
    (maxLength === 10 && /کد\s*ملی|ملی|شماره|تلفن|موبایل/i.test(String(label || "")));
  const normalizeInput = function (raw) {
    if (!usesPersianDigits || typeof Formatters === "undefined") return raw;
    return Formatters.toEnglishDigits
      ? Formatters.toEnglishDigits(raw)
      : raw;
  };
  const displayValue =
    usesPersianDigits &&
    typeof Formatters !== "undefined" &&
    Formatters.toPersianDigits
      ? Formatters.toPersianDigits(value ?? "")
      : value ?? "";
  const displayPlaceholder =
    usesPersianDigits &&
    placeholder &&
    typeof Formatters !== "undefined" &&
    Formatters.toPersianDigits
      ? Formatters.toPersianDigits(placeholder)
      : placeholder;
  const controlBase = `focus-ring w-full px-3 py-2.5 text-sm rounded-xl border transition-all duration-200 placeholder:text-slate-400 ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"} disabled:bg-slate-100 disabled:text-slate-500`;
  const effectiveType = type === "number" && usesPersianDigits ? "text" : type;
  const effectiveInputMode = inputMode || (usesPersianDigits ? "numeric" : undefined);
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <input
        id={name}
        name={name}
        type={effectiveType}
        value={displayValue}
        placeholder={displayPlaceholder}
        disabled={disabled}
        maxLength={maxLength}
        inputMode={effectiveInputMode}
        onChange={function (e) {
          onChange && onChange(normalizeInput(e.target.value));
        }}
        className={controlBase}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-required={required}
      />
      {error && (
        <p
          id={`${name}-error`}
          className="text-xs text-red-600 inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-sm">error</span>
          {error}
        </p>
      )}
    </div>
  );
}

// ===================== TEXTAREA =====================

function Textarea({
  label,
  name,
  value,
  onChange,
  placeholder,
  required,
  error,
  disabled,
  maxLength,
  rows = 3,
  className = "",
}) {
  const controlBase = `focus-ring w-full px-3 py-2.5 text-sm rounded-xl border transition-all duration-200 placeholder:text-slate-400 resize-none ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"} disabled:bg-slate-100`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <textarea
        id={name}
        name={name}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        rows={rows}
        onChange={function (e) {
          onChange && onChange(e.target.value);
        }}
        className={controlBase}
        aria-required={required}
      />
      {maxLength && value && (
        <p className="text-xs text-slate-400 text-left">
          {typeof Formatters !== "undefined" && Formatters.toPersianDigits
            ? Formatters.toPersianDigits(String(value.length)) +
              "/" +
              Formatters.toPersianDigits(String(maxLength))
            : `${value.length}/${maxLength}`}
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function formatOptionLabel(label) {
  if (label == null) return label;
  if (typeof Formatters !== "undefined" && Formatters.toPersianDigits) {
    return Formatters.toPersianDigits(String(label));
  }
  return label;
}

// ===================== SELECT =====================

function Select({
  label,
  name,
  value,
  onChange,
  options = [],
  required,
  error,
  placeholder,
  disabled,
  className = "",
}) {
  const controlBase = `focus-ring ui-select w-full ps-3 pe-10 py-2.5 text-sm rounded-xl border transition-all duration-200 ${error ? "border-red-300 bg-red-50/70 text-red-900" : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]"}`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <select
        id={name}
        value={value}
        disabled={disabled}
        onChange={function (e) {
          onChange && onChange(e.target.value);
        }}
        className={controlBase}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(function (opt) {
          return (
            <option
              key={opt.value || opt}
              value={opt.value || opt}
              disabled={Boolean(opt.disabled)}
            >
              {formatOptionLabel(opt.label || opt)}
            </option>
          );
        })}
      </select>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ===================== SEARCHABLE SELECT =====================

function SearchableSelect({
  label,
  name,
  value,
  onChange,
  options = [],
  required,
  error,
  placeholder,
  loading,
  disabled,
  className = "",
}) {
  const wrapRef = React.useRef(null);
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const selected = options.find(function (opt) {
    return String(opt.value || opt.path || "") === String(value || "");
  });
  const displayLabel = selected ? selected.label || selected.name : "";

  React.useEffect(function () {
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return function () {
      document.removeEventListener("mousedown", onDocClick);
    };
  }, []);

  const filtered = options.filter(function (opt) {
    var lbl = String(opt.label || opt.name || "").toLowerCase();
    var q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    return lbl.indexOf(q) >= 0;
  });

  const controlBase =
    "focus-ring w-full ps-3 pe-3 py-2.5 text-sm rounded-xl border transition-all duration-200 " +
    (error
      ? "border-red-300 bg-red-50/70 text-red-900"
      : "border-[var(--border)] bg-white text-slate-800 hover:border-[var(--border-strong)]") +
    (disabled ? " bg-slate-100 text-slate-500 cursor-not-allowed" : " cursor-pointer");

  var showSearch = options.length > 5;

  return (
    <div className={"flex flex-col gap-1.5 relative " + className} ref={wrapRef}>
      {label && (
        <label htmlFor={name} className="text-sm font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 mr-1">*</span>}
        </label>
      )}
      <button
        type="button"
        id={name}
        disabled={disabled || loading}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={function () {
          if (disabled || loading) return;
          setOpen(function (v) {
            return !v;
          });
        }}
        className={controlBase + " text-right flex items-center justify-between gap-3"}
      >
        <span className={"min-w-0 truncate " + (displayLabel ? "text-slate-800 font-medium" : "text-slate-400")}>
          {loading ? "در حال بارگذاری…" : displayLabel || placeholder || "انتخاب کنید"}
        </span>
        <span
          className={
            "material-symbols-outlined text-[1.25rem] flex-shrink-0 ms-1 " +
            (open ? "text-slate-600" : "text-slate-400")
          }
          aria-hidden="true"
        >
          {open ? "expand_less" : "expand_more"}
        </span>
      </button>
      {open && !disabled && !loading && (
        <div className="absolute z-50 top-full mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.12)]">
          {showSearch ? (
            <div className="border-b border-slate-100 p-2">
              <input
                type="text"
                value={query}
                onChange={function (e) {
                  setQuery(e.target.value);
                }}
                placeholder="جستجو…"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                autoFocus
              />
            </div>
          ) : null}
          <ul className="max-h-56 overflow-y-auto py-1" role="listbox">
            {filtered.length === 0 && (
              <li className="px-3 py-3 text-xs text-slate-500">موردی یافت نشد</li>
            )}
            {filtered.map(function (opt) {
              var optValue = opt.value || opt.path;
              var active = String(optValue) === String(value || "");
              return (
                <li key={optValue} role="option" aria-selected={active}>
                  <button
                    type="button"
                    className={
                      "flex w-full items-center gap-2 px-3 py-2.5 text-right text-sm transition-colors " +
                      (active
                        ? "bg-blue-50 font-semibold text-blue-800"
                        : "text-slate-700 hover:bg-slate-50")
                    }
                    onClick={function () {
                      onChange && onChange(optValue, opt);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {formatOptionLabel(opt.label || opt.name)}
                    </span>
                    {active ? (
                      <span
                        className="material-symbols-outlined flex-shrink-0 text-[18px] text-blue-600"
                        aria-hidden="true"
                      >
                        check
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function DateInput(props) {
  return <PersianDatePicker {...props} />;
}
