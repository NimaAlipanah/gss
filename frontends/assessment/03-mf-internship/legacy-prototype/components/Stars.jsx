// ===================== STARS =====================

function Stars({ rating, total, onRate, showValue = true }) {
  const [hover, setHover] = React.useState(0);
  var fa =
    typeof Formatters !== 'undefined' && Formatters.toPersianDigits
      ? Formatters.toPersianDigits.bind(Formatters)
      : function (v) {
          return v == null ? '' : String(v);
        };
  var active = hover || Number(rating) || 0;

  return (
    <div className="flex items-center gap-2">
      <div className="flex" role={onRate ? 'radiogroup' : undefined} aria-label="امتیاز">
        {[1, 2, 3, 4, 5].map(function (s) {
          return (
            <button
              key={s}
              type="button"
              onClick={function () {
                if (!onRate) return;
                // کلیک مجدد روی همان ستاره = حذف امتیاز
                onRate(Number(rating) === s ? null : s);
              }}
              onMouseEnter={function () {
                if (onRate) setHover(s);
              }}
              onMouseLeave={function () {
                setHover(0);
              }}
              className={
                'text-lg md:text-xl transition-colors ' +
                (active >= s ? 'text-amber-400' : 'text-slate-300') +
                ' ' +
                (onRate ? 'cursor-pointer hover:scale-105' : 'cursor-default')
              }
              disabled={!onRate}
              aria-label={fa(s) + ' ستاره'}
              aria-checked={onRate ? Number(rating) === s : undefined}
              role={onRate ? 'radio' : undefined}
            >
              ★
            </button>
          );
        })}
      </div>
      {showValue && rating != null && total != null ? (
        <span className="text-xs md:text-sm text-slate-500">
          {fa(rating) + ' (' + fa(total) + ' نظر)'}
        </span>
      ) : null}
      {showValue && rating != null && total == null && onRate ? (
        <span className="text-xs text-slate-500">{fa(rating) + ' از ۵'}</span>
      ) : null}
      {showValue && rating == null && onRate ? (
        <span className="text-xs text-slate-400">امتیاز را انتخاب کنید</span>
      ) : null}
    </div>
  );
}
