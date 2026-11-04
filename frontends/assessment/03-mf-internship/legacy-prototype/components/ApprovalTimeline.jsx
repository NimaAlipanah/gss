// ===================== APPROVAL TIMELINE =====================
// Vertical timeline showing the approval chain status

function formatTimelineTimestamp(value) {
  return Formatters.toPersianDigits(DateUtils.formatDisplayDateTime(value));
}

function ApprovalTimeline({ request, entries }) {
  if (!request || !Array.isArray(request.levels) || request.levels.length === 0) return null;

  function renderIcon(icon, className) {
    return (
      <span className={"material-symbols-outlined leading-none " + (className || "")}>
        {icon}
      </span>
    );
  }

  var iconMap = {
    approved: "task_alt",
    rejected: "cancel",
    returned: "assignment_return",
    recalled: "replay",
    pending: "pending_actions",
    viewed: "visibility",
    waiting: "more_horiz",
  };

  var toneMap = {
    approved: {
      dot: "bg-emerald-100 text-emerald-700 border-emerald-200",
      line: "bg-emerald-300",
    },
    rejected: {
      dot: "bg-red-100 text-red-700 border-red-200",
      line: "bg-red-200",
    },
    returned: {
      dot: "bg-amber-100 text-amber-700 border-amber-200",
      line: "bg-amber-200",
    },
    recalled: {
      dot: "bg-violet-100 text-violet-700 border-violet-200",
      line: "bg-violet-200",
    },
    pending: {
      dot: "bg-blue-100 text-blue-700 border-blue-200",
      line: "bg-blue-200",
    },
    viewed: {
      dot: "bg-sky-100 text-sky-700 border-sky-200",
      line: "bg-sky-200",
    },
    waiting: {
      dot: "bg-slate-100 text-slate-400 border-slate-200",
      line: "bg-slate-200",
    },
  };

  var levelIconMap = {
    manager: "school",
    region_expert: "map",
    province_expert: "domain",
    hq: "apartment",
  };

  var actionMetaMap = {
    created: { label: "ایجاد مجوز", icon: "note_add", badgeVariant: "primary" },
    submit: { label: "ارسال برای بررسی", icon: "send", badgeVariant: "primary" },
    resubmit: { label: "ارسال مجدد", icon: "forward", badgeVariant: "primary" },
    approve: { label: "تایید مرحله", icon: "task_alt", badgeVariant: "success" },
    reject: { label: "رد درخواست", icon: "cancel", badgeVariant: "danger" },
    return: { label: "بازگشت برای اصلاح", icon: "assignment_return", badgeVariant: "warning" },
    recall: { label: "بازگردانی از کارتابل", icon: "replay", badgeVariant: "purple" },
    recall_failed: { label: "بازگردانی ناموفق", icon: "error", badgeVariant: "danger" },
  };

  function resolveEntryLevelIndex(entry) {
    if (!entry) return -1;
    if (entry.action === "created" || entry.action === "submit" || entry.action === "resubmit") {
      return Number.isInteger(entry.toLevel) ? entry.toLevel : 0;
    }
    if (Number.isInteger(entry.fromLevel) && entry.fromLevel >= 0) return entry.fromLevel;
    if (Number.isInteger(entry.toLevel) && entry.toLevel >= 0) return entry.toLevel;
    return -1;
  }

  var stageEntriesByLevel = {};
  (Array.isArray(entries) ? entries : []).forEach(function (entry) {
    if (!entry || entry.action === "view" || entry.action === "recall_failed") return;
    var levelIndex = resolveEntryLevelIndex(entry);
    if (levelIndex < 0) return;
    if (!stageEntriesByLevel[levelIndex]) stageEntriesByLevel[levelIndex] = [];
    stageEntriesByLevel[levelIndex].push(entry);
  });

  function entryTimeMs(entry) {
    if (!entry || entry.timestamp == null || entry.timestamp === "") return 0;
    var norm = DateUtils.normalizeInstantForDisplay(entry.timestamp);
    var ms = Date.parse(norm || String(entry.timestamp));
    return Number.isNaN(ms) ? 0 : ms;
  }

  Object.keys(stageEntriesByLevel).forEach(function (levelKey) {
    stageEntriesByLevel[levelKey].sort(function (a, b) {
      return entryTimeMs(a) - entryTimeMs(b);
    });
  });

  var processStartAt = null;
  var processStartMs = Number.POSITIVE_INFINITY;
  (Array.isArray(entries) ? entries : []).forEach(function (entry) {
    var ms = entryTimeMs(entry);
    if (ms > 0 && ms < processStartMs) {
      processStartMs = ms;
      processStartAt = entry.timestamp;
    }
  });

  return (
    <div className="relative py-2">
      <div className="mb-4 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/60 px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-white shadow-sm">
              {renderIcon("flag", "text-base")}
            </span>
            <div>
              <p className="text-sm font-bold text-indigo-800">شروع فرآیند</p>
              <p className="text-[11px] text-slate-600">ارسال درخواست و شروع گردش تأیید از این نقطه</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            {renderIcon("south", "text-sm")}
            <span>از بالا به پایین · قدیمی‌تر → جدیدتر</span>
          </div>
          {processStartAt ? (
            <span className="text-[11px] font-bold text-slate-600 tabular-nums">
              {formatTimelineTimestamp(processStartAt)}
            </span>
          ) : null}
        </div>
      </div>
      {request.levels.map(function (level, i) {
        var isActive =
          i === request.currentLevel &&
          (request.status === "in_progress" || request.status === "returned");
        var icon = iconMap[level.status] || "circle";
        var levelIcon = levelIconMap[level.role] || "account_tree";
        var tone = toneMap[level.status] || toneMap.waiting;
        var isLast = i === request.levels.length - 1;

        return (
          <div key={i} className="relative flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={
                  "flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm transition-all " +
                  tone.dot +
                  (isActive ? " ring-2 ring-blue-300 ring-offset-2" : "")
                }
              >
                {renderIcon(icon, "text-xl")}
              </div>
              {!isLast && (
                <div
                  className={
                    "mt-1 min-h-7 w-0.5 flex-1 rounded-full " + tone.line
                  }
                />
              )}
            </div>
            <div className="min-w-0 flex-1 pb-5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={
                    "inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm " +
                    (isActive ? "border-blue-200 text-blue-700" : "")
                  }
                >
                  {renderIcon(levelIcon, "text-xl")}
                </span>
                <span
                  className={
                    "text-sm font-semibold " +
                    (isActive ? "text-blue-700" : "text-slate-800")
                  }
                >
                  {level.label}
                </span>
                <StatusBadge status={level.status} />
              </div>
              {level.assignedAt && !level.decidedAt && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {"ارجاع در " + formatTimelineTimestamp(level.assignedAt)}
                </p>
              )}
              {stageEntriesByLevel[i] &&
                stageEntriesByLevel[i].length === 0 &&
                level.decidedAt && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatTimelineTimestamp(level.decidedAt)}
                </p>
              )}
              {stageEntriesByLevel[i] &&
                stageEntriesByLevel[i].length === 0 &&
                level.comment && (
                <p className="mt-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  {level.comment}
                </p>
              )}
              {Array.isArray(stageEntriesByLevel[i]) &&
                stageEntriesByLevel[i].length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {stageEntriesByLevel[i].map(function (entry, entryIndex) {
                      var meta = actionMetaMap[entry.action] || {
                        label: entry.actionLabel || entry.action || "رویداد",
                        icon: "history",
                        badgeVariant: "default",
                      };
                      var entryLabel = entry.actionLabel || meta.label;
                      return (
                        <div
                          key={String(entry.id || i + "_" + entryIndex)}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                                {renderIcon(meta.icon, "text-[14px]")}
                              </span>
                              <span className="text-[11px] font-bold text-slate-800">
                                {entryLabel}
                              </span>
                              <Badge variant={meta.badgeVariant}>{entryLabel}</Badge>
                            </div>
                            <span className="text-[11px] text-slate-500">
                              {formatTimelineTimestamp(entry.timestamp)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {"توسط " + (entry.actorName || "-")}
                          </p>
                          <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-700">
                            {entry.comment || "برای این اقدام توضیحی ثبت نشده است."}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>
          </div>
        );
      })}
      {request.status === "approved" && (
        <div className="mt-1 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-700">
          {renderIcon("verified", "ml-1 text-base align-middle")}
          {"تایید نهایی شده"}
        </div>
      )}
      {request.status === "rejected" && (
        <div className="mt-1 rounded-2xl border border-red-200 bg-red-50 p-3 text-center text-sm font-semibold text-red-700">
          {renderIcon("block", "ml-1 text-base align-middle")}
          {"رد شده"}
        </div>
      )}
      {request.status === "returned" && (
        <div className="mt-1 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-center text-sm font-semibold text-amber-700">
          {renderIcon("assignment_return", "ml-1 text-base align-middle")}
          {"بازگشت جهت اصلاح"}
        </div>
      )}
    </div>
  );
}
