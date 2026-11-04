function AdvancedFilterPanel({
  title,
  subtitle,
  searchValue,
  onSearchChange,
  filters,
  onFilterChange,
  onReset,
  onApplyPreset,
  applyPresetLabel,
  applyPresetVariant = "secondary",
  resetVariant = "outline",
  totalCount,
  filteredCount,
  showCountBadge = true,
  defaultOpen = false,
  variant = "card",
}) {
  var _useOpen = React.useState(!!defaultOpen);
  var isOpen = _useOpen[0];
  var setIsOpen = _useOpen[1];
  var isFlat = variant === "flat";

  function renderFilterField(filter) {
    var key = filter.key;
    var type = filter.type || "select";
    var value = filter.value == null ? "" : String(filter.value);
    var baseClass =
      "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition-all focus:border-cyan-400 focus:shadow-[0_0_0_4px_rgba(34,211,238,0.12)]";

    if (type === "date") {
      return (
        <PersianDatePicker
          name={key}
          value={value}
          onChange={function (nextValue) {
            onFilterChange && onFilterChange(key, nextValue || "");
          }}
          placeholder={filter.placeholder || "انتخاب تاریخ"}
          openDirection="down"
        />
      );
    }

    if (type === "select") {
      return (
        <select
          value={value}
          disabled={!!filter.disabled}
          onChange={function (e) {
            onFilterChange && onFilterChange(key, e.target.value);
          }}
          className={
            baseClass + (filter.disabled ? " cursor-not-allowed bg-slate-50 text-slate-400" : "")
          }
        >
          {(filter.options || []).map(function (option) {
            return (
              <option key={String(option.value)} value={String(option.value)}>
                {option.label}
              </option>
            );
          })}
        </select>
      );
    }

    return (
      <input
        type={type === "number" ? "number" : "text"}
        value={value}
        placeholder={filter.placeholder || ""}
        min={filter.min}
        max={filter.max}
        onChange={function (e) {
          onFilterChange && onFilterChange(key, e.target.value);
        }}
        className={baseClass}
      />
    );
  }

  return (
    <section
      className={
        isFlat
          ? "space-y-2 " + (isOpen ? "pb-1" : "")
          : "rounded-2xl border border-slate-200 bg-[linear-gradient(135deg,#ffffff_0%,#f8fafc_55%,#eff6ff_100%)] shadow-sm " +
            (isOpen ? "p-4 sm:p-5" : "p-3 sm:p-3.5")
      }
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 truncate">
            {title || "فیلتر پیشرفته"}
          </h3>
          {isOpen && subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        {showCountBadge ? (
          <div className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] text-slate-600">
            {Formatters.toPersianDigits(filteredCount || 0) + " از " + Formatters.toPersianDigits(totalCount || 0) + " مورد"}
          </div>
        ) : null}
      </div>

      <div className={isOpen ? "mt-4" : "mt-2"}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Btn
            variant="secondary"
            size="sm"
            icon={isOpen ? "expand_less" : "expand_more"}
            onClick={function () {
              setIsOpen(function (prev) {
                return !prev;
              });
            }}
          >
            {isOpen ? "بستن فیلترها" : "نمایش فیلترها"}
          </Btn>
          <div className="flex items-center gap-2 flex-wrap">
            {typeof onApplyPreset === "function" && applyPresetLabel ? (
              <Btn
                variant={applyPresetVariant}
                size="sm"
                icon="tune"
                onClick={onApplyPreset}
              >
                {applyPresetLabel}
              </Btn>
            ) : null}
            {typeof onReset === "function" ? (
              <Btn variant={resetVariant} size="sm" icon="filter_alt_off" onClick={onReset}>
                پاک کردن فیلترها
              </Btn>
            ) : null}
          </div>
        </div>

        {isOpen ? (
          <div className="mt-3 grid grid-cols-1 gap-3 fade-in">
            <div className="relative">
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                <span className="material-symbols-outlined text-base leading-none">search</span>
              </span>
              <input
                type="text"
                value={searchValue || ""}
                placeholder="جست‌وجو در عنوان، توضیحات، وضعیت و جزئیات..."
                onChange={function (e) {
                  onSearchChange && onSearchChange(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-10 pl-3 text-sm text-slate-700 outline-none transition-all focus:border-cyan-400 focus:shadow-[0_0_0_4px_rgba(34,211,238,0.12)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(filters || []).map(function (filter) {
                return (
                  <div key={filter.key} className="space-y-1">
                    <label className="text-xs font-semibold text-slate-600">{filter.label}</label>
                    {renderFilterField(filter)}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
