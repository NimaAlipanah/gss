// ===================== ACTION FEEDBACK PAGE =====================
// Unified outcome page for high-impact create/register flows

function ActionFeedbackPage() {
  var feedback = useStore(function (s) {
    return s.actionFeedback;
  });

  function goTo(route) {
    Actions.clearActionFeedback();
    Actions.navigate(route || "dashboard");
  }

  if (!feedback) {
    return (
      <div className="max-w-3xl mx-auto fade-in">
        <EmptyState
          icon="check_circle"
          title="موردی برای نمایش وجود ندارد"
          description="نتیجه عملیات قبلا بسته شده یا اطلاعات آن در دسترس نیست."
          action={
            <Btn
              icon="dashboard"
              onClick={function () {
                goTo("dashboard");
              }}
            >
              بازگشت به داشبورد
            </Btn>
          }
        />
      </div>
    );
  }

  var toneMap = {
    success: {
      shell: "from-emerald-50 to-white border-emerald-200",
      iconWrap: "bg-emerald-100 text-emerald-700",
      badge: "success",
    },
    warning: {
      shell: "from-amber-50 to-white border-amber-200",
      iconWrap: "bg-amber-100 text-amber-700",
      badge: "warning",
    },
    error: {
      shell: "from-red-50 to-white border-red-200",
      iconWrap: "bg-red-100 text-red-700",
      badge: "danger",
    },
    info: {
      shell: "from-blue-50 to-white border-blue-200",
      iconWrap: "bg-blue-100 text-blue-700",
      badge: "primary",
    },
  };

  var type = feedback.type || "success";
  var tone = toneMap[type] || toneMap.success;
  var meta = Array.isArray(feedback.meta) ? feedback.meta.filter(Boolean) : [];
  var nextSteps = Array.isArray(feedback.nextSteps)
    ? feedback.nextSteps.filter(Boolean)
    : [];
  var backRoute = feedback.backRoute || feedback.fromRoute || "dashboard";
  var nextRoute = feedback.nextRoute || backRoute || "dashboard";
  var primaryLabel = feedback.primaryLabel || "ادامه";
  var secondaryLabel = feedback.secondaryLabel || "بازگشت";
  var actionKindLabel = feedback.actionKindLabel || "ثبت عملیات";
  var icon =
    feedback.icon ||
    (type === "success"
      ? "task_alt"
      : type === "warning"
        ? "warning"
        : type === "error"
          ? "error"
          : "info");

  return (
    <div className="max-w-4xl mx-auto space-y-4 fade-in">
      <Card className="overflow-hidden" padding={false}>
        <div className="p-4 md:p-6 space-y-5">
          <div
            className={`rounded-2xl border bg-gradient-to-b ${tone.shell} p-4 md:p-5`}
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${tone.iconWrap}`}
                >
                  <span className="material-symbols-outlined text-2xl">
                    {icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg md:text-xl font-extrabold text-slate-900">
                    {feedback.title || "عملیات با موفقیت انجام شد"}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 leading-7">
                    {feedback.message || "نتیجه عملیات ثبت شد."}
                  </p>
                  {feedback.description && (
                    <p className="text-xs text-slate-500 mt-2 leading-6">
                      {feedback.description}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={tone.badge}>{actionKindLabel}</Badge>
                {feedback.createdAt && (
                  <Badge variant="default">{feedback.createdAt}</Badge>
                )}
              </div>
            </div>
          </div>
          {meta.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {meta.map(function (item, idx) {
                return (
                  <div
                    key={String(item.label || "meta") + "_" + idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="text-[11px] text-slate-500">
                      {item.label || "مقدار"}
                    </div>
                    <div className="text-sm font-semibold text-slate-800 mt-1 break-words">
                      {item.value == null ? "-" : String(item.value)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {nextSteps.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs font-bold text-slate-700 mb-2.5">
                گام‌های بعدی
              </div>
              <div className="space-y-2">
                {nextSteps.map(function (step, idx) {
                  return (
                    <div
                      key={"step_" + idx}
                      className="flex items-start gap-2 text-sm text-slate-600"
                    >
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-7">{step}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2.5 justify-end pt-1">
            <Btn
              variant="secondary"
              icon="arrow_forward"
              onClick={function () {
                goTo(backRoute);
              }}
            >
              {secondaryLabel}
            </Btn>
            <Btn
              icon="task_alt"
              onClick={function () {
                goTo(nextRoute);
              }}
            >
              {primaryLabel}
            </Btn>
          </div>
        </div>
      </Card>
    </div>
  );
}
