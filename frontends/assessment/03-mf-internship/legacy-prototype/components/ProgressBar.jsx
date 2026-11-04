// ===================== PROGRESS BAR =====================

function ProgressBar({ value, max, color = "blue", label }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.round((value / safeMax) * 100));
  const fa =
    typeof Formatters !== "undefined" && Formatters.formatDigits
      ? Formatters.formatDigits.bind(Formatters)
      : function (v) {
          return v;
        };
  const colors = {
    blue: "progress-bar-fill-primary",
    green: "bg-green-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
  };
  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between text-xs text-slate-600 mb-1.5">
          <span>{fa(label)}</span>
          <span className="font-semibold">{`${fa(value)}/${fa(safeMax)}`}</span>
        </div>
      )}
      <div className="progress-fill">
        <div
          className={`progress-bar ${colors[color]}`}
          style={{ width: pct + "%" }}
        />
      </div>
    </div>
  );
}
