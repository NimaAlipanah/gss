// ===================== SLA TIMER =====================
// Visual SLA countdown indicator

function SlaTimer({ assignedAt, startAt, slaHours }) {
  var effectiveStart = startAt || assignedAt;
  if (!effectiveStart || !slaHours) return null;

  var elapsed = DateUtils.hoursElapsedSince(effectiveStart);
  var remaining = Math.max(0, slaHours - elapsed);
  var isOverdue = remaining <= 0;
  var isWarning = remaining > 0 && remaining <= slaHours * 0.25;

  var displayText;
  if (isOverdue) {
    var overdueHours = Math.floor(elapsed - slaHours);
    displayText = overdueHours + " ساعت از مهلت گذشته";
  } else {
    var remainingHours = Math.floor(remaining);
    displayText = remainingHours + " ساعت مانده";
  }

  var colorClass;
  if (isOverdue) {
    colorClass = "bg-red-100 text-red-700 border-red-200";
  } else if (isWarning) {
    colorClass = "bg-amber-100 text-amber-700 border-amber-200";
  } else {
    colorClass = "bg-green-100 text-green-700 border-green-200";
  }

  return (
    <span
      className={
        "inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border font-semibold " +
        colorClass
      }
    >
      <MIcon icon={isOverdue ? "timer_off" : "timer"} className="text-sm" />
      {displayText}
    </span>
  );
}
