// ===================== TOAST =====================

function ToastContainer() {
  const toasts = useStore(function (s) {
    return Array.isArray(s.toasts) ? s.toasts : [];
  });
  const typeStyles = {
    success: "bg-green-50 text-green-800 border-green-200",
    error: "bg-red-50 text-red-800 border-red-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    info: "bg-blue-50 text-blue-800 border-blue-200",
  };
  const typeIcons = {
    success: "check_circle",
    error: "error",
    warning: "warning",
    info: "info",
  };

  React.useEffect(function () {
    if (!Array.isArray(toasts) || toasts.length === 0) return;
    if (typeof Actions === "undefined" || !Actions || typeof Actions.removeToast !== "function") return;
    toasts.forEach(function (t) {
      if (!t || t.closing) return;
      var createdAt = Number(t.createdAt || 0);
      if (!Number.isFinite(createdAt) || createdAt <= 0) {
        Actions.removeToast(t.id);
      }
    });
    var timer = setInterval(function () {
      var now = Date.now();
      toasts.forEach(function (t) {
        if (!t || t.closing) return;
        var createdAt = Number(t.createdAt || 0);
        var durationMs = Number(t.durationMs || 3500);
        if (!Number.isFinite(createdAt) || createdAt <= 0) {
          Actions.removeToast(t.id);
          return;
        }
        if (!Number.isFinite(durationMs) || durationMs <= 0) durationMs = 3500;
        if (now - createdAt >= durationMs + 500) {
          Actions.removeToast(t.id);
        }
      });
    }, 1000);
    return function () {
      clearInterval(timer);
    };
  }, [toasts]);

  if (toasts.length === 0) return null;

  var node = (
    <div className="toast-container" role="alert" aria-live="polite">
      {toasts.map(function (t) {
        return (
          <div
            key={t.id}
            className={`toast ${t.closing ? "toast-leaving " : ""}${typeStyles[t.type] || typeStyles.success}`}
          >
            <span className="material-symbols-outlined text-lg">
              {typeIcons[t.type] || "check_circle"}
            </span>
            <span className="leading-6">{t.message}</span>
          </div>
        );
      })}
    </div>
  );

  // مثل Modal به body پورتال شود تا زیر مودال (z-index بالاتر) نماند
  var portalApi =
    (typeof ReactDOM !== "undefined" && ReactDOM) ||
    (typeof window !== "undefined" && window.ReactDOM) ||
    null;
  if (portalApi && portalApi.createPortal && typeof document !== "undefined") {
    return portalApi.createPortal(node, document.body);
  }
  return node;
}
