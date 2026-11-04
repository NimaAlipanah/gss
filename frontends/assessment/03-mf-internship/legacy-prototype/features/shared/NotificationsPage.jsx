// ===================== NOTIFICATIONS PAGE =====================

function NotificationsPage({ user }) {
  var currentUser =
    user ||
    useStore(function (s) {
      return s.currentUser;
    });
  var notifications =
    useStore(function (s) {
      return Array.isArray(s.notifications) ? s.notifications : [];
    }) || [];

  if (!currentUser || !currentUser.id) return null;

  function toSortableTime(value) {
    if (value == null) return 0;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (value instanceof Date) return value.getTime();
    if (typeof value !== "string") return 0;
    var raw = value.trim();
    if (!raw) return 0;
    if (/^\d+$/.test(raw)) return Number(raw);
    var parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
    var m = raw.match(
      /^(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/,
    );
    if (m) {
      var y = Number(m[1]);
      var mo = Number(m[2]);
      var d = Number(m[3]);
      var h = Number(m[4] || 0);
      var mi = Number(m[5] || 0);
      return (((y * 100 + mo) * 100 + d) * 100 + h) * 100 + mi;
    }
    return 0;
  }

  function displayCreatedAt(value) {
    if (typeof value === "number" && Number.isFinite(value))
      return DateUtils.formatDisplayDateTime(value);
    if (typeof value === "string" && value.trim()) return value;
    return "-";
  }

  var iconMap = {
    approval_pending: "assignment",
    recall_success: "replay",
    recall_failed: "block",
    sla_warning: "warning",
    returned: "undo",
    rejected: "cancel",
    timing_approved_hq: "verified_user",
    location_assigned: "place",
    guest_assigned: "school",
    location_correction: "edit_location_alt",
    toast_success: "check_circle",
    toast_error: "error",
    toast_warning: "warning",
    toast_info: "info",
  };

  var colorMap = {
    approval_pending: "text-blue-600 bg-blue-50",
    recall_success: "text-purple-600 bg-purple-50",
    recall_failed: "text-red-600 bg-red-50",
    sla_warning: "text-amber-600 bg-amber-50",
    returned: "text-orange-600 bg-orange-50",
    rejected: "text-red-600 bg-red-50",
    timing_approved_hq: "text-emerald-700 bg-emerald-50",
    location_assigned: "text-green-600 bg-green-50",
    guest_assigned: "text-indigo-600 bg-indigo-50",
    location_correction: "text-orange-600 bg-orange-50",
    toast_success: "text-green-600 bg-green-50",
    toast_error: "text-red-600 bg-red-50",
    toast_warning: "text-amber-600 bg-amber-50",
    toast_info: "text-blue-600 bg-blue-50",
  };

  var myNotifs = notifications
    .filter(function (n) {
      return (
        n.recipientId != null &&
        String(n.recipientId) === String(currentUser.id)
      );
    })
    .sort(function (a, b) {
      return toSortableTime(b.createdAt) - toSortableTime(a.createdAt);
    });

  var unreadCount = myNotifs.filter(function (n) {
    return !n.isRead;
  }).length;

  function handleNotifClick(ntf) {
    if (!ntf.isRead) Actions.markNotificationRead(ntf.id);
  }

  function handleReadAll() {
    var result = Actions.markAllNotificationsRead(currentUser.id);
    if (result && unreadCount > 0) {
      Actions.showToast("همه اعلان‌ها خوانده شد", "success", {
        mirrorToNotifications: false,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h2 className="text-lg font-bold text-gray-800">همه اعلان‌ها</h2>
          <p className="mt-1 text-sm text-gray-500">
            {unreadCount > 0
              ? unreadCount + " اعلان خوانده نشده دارید."
              : "همه اعلان‌های شما خوانده شده‌اند."}
          </p>
        </div>
        <div className="page-header-actions">
          <button
            onClick={handleReadAll}
            disabled={unreadCount === 0}
            className={
              "flex items-center gap-1 px-4 py-2 text-sm rounded-lg transition-colors " +
              (unreadCount === 0
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200")
            }
          >
            <MIcon icon="done_all" className="text-base" />
            خواندن همه
          </button>
        </div>
      </div>

      {myNotifs.length === 0 ? (
        <EmptyState
          icon="notifications"
          title="اعلانی وجود ندارد"
          description="اعلان‌های جدید شما در این صفحه نمایش داده می‌شود."
        />
      ) : (
        <Card padding={false}>
          <div className="divide-y divide-slate-100">
            {myNotifs.map(function (ntf) {
              return (
                <button
                  key={ntf.id}
                  onClick={function () {
                    handleNotifClick(ntf);
                  }}
                  className={
                    "w-full text-right p-4 hover:bg-slate-50 transition-colors " +
                    (!ntf.isRead ? "bg-blue-50/40" : "bg-white")
                  }
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={
                        "material-symbols-outlined text-lg leading-none mt-0.5 w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 " +
                        (colorMap[ntf.type] || "text-slate-500 bg-slate-100")
                      }
                    >
                      {iconMap[ntf.type] || "info"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <p
                          className={
                            "text-sm leading-6 text-slate-700 " +
                            (!ntf.isRead ? "font-semibold" : "")
                          }
                        >
                          {ntf.message}
                        </p>
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          {displayCreatedAt(ntf.createdAt)}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <span
                          className={
                            "inline-flex items-center rounded-full px-2 py-1 " +
                            (!ntf.isRead
                              ? "bg-blue-100 text-blue-700"
                              : "bg-slate-100 text-slate-500")
                          }
                        >
                          {!ntf.isRead ? "خوانده نشده" : "خوانده شده"}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
