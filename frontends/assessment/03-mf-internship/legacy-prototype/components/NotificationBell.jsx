// ===================== NOTIFICATION BELL =====================

function NotificationBell({ userId }) {
  var notifications =
    useStore(function (s) {
      return Array.isArray(s.notifications) ? s.notifications : [];
    }) || [];
  if (userId == null) return null;

  var normalizedUserId = String(userId);
  var myNotifs = notifications.filter(function (n) {
    return n.recipientId != null && String(n.recipientId) === normalizedUserId;
  });
  var unreadCount = myNotifs.filter(function (n) {
    return !n.isRead;
  }).length;

  var _useState = React.useState(false);
  var isOpen = _useState[0];
  var setIsOpen = _useState[1];
  var _usePopupStyleState = React.useState(null);
  var popupStyle = _usePopupStyleState[0];
  var setPopupStyle = _usePopupStyleState[1];

  var dropdownRef = React.useRef(null);
  var buttonRef = React.useRef(null);
  var portalRootRef = React.useRef(null);

  React.useEffect(function () {
    if (typeof document === "undefined") return undefined;
    var node = document.createElement("div");
    portalRootRef.current = node;
    document.body.appendChild(node);
    return function () {
      portalRootRef.current = null;
      var nodeToRemove = node;
      queueMicrotask(function () {
        try {
          if (nodeToRemove.parentNode) nodeToRemove.parentNode.removeChild(nodeToRemove);
        } catch (e) {
          /* already removed */
        }
      });
    };
  }, []);

  React.useEffect(
    function () {
      if (!isOpen) {
        setPopupStyle(null);
        return;
      }

      function updatePopupPosition() {
        if (!buttonRef.current || typeof window === "undefined") return;
        var rect = buttonRef.current.getBoundingClientRect();
        var viewportWidth = window.innerWidth || 0;
        var popupWidth = Math.min(384, Math.max(0, viewportWidth - 16));
        var nextLeft = rect.left;
        if (nextLeft + popupWidth > viewportWidth - 8) {
          nextLeft = viewportWidth - popupWidth - 8;
        }
        if (nextLeft < 8) nextLeft = 8;

        setPopupStyle({
          position: "fixed",
          top: rect.bottom + 8,
          left: nextLeft,
          width: popupWidth,
          maxWidth: "calc(100vw - 1rem)",
          zIndex: "var(--z-notifications)",
        });
      }

      updatePopupPosition();
      window.addEventListener("resize", updatePopupPosition);
      window.addEventListener("scroll", updatePopupPosition, true);
      return function () {
        window.removeEventListener("resize", updatePopupPosition);
        window.removeEventListener("scroll", updatePopupPosition, true);
      };
    },
    [isOpen],
  );

  React.useEffect(
    function () {
      function handleClickOutside(e) {
        var isInsideDropdown =
          dropdownRef.current && dropdownRef.current.contains(e.target);
        var isInsidePortal =
          portalRootRef.current && portalRootRef.current.contains(e.target);
        if (!isInsideDropdown && !isInsidePortal) setIsOpen(false);
      }
      if (isOpen) document.addEventListener("mousedown", handleClickOutside);
      return function () {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    },
    [isOpen],
  );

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
    if (!m) return 0;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var h = Number(m[4] || 0);
    var mi = Number(m[5] || 0);
    return (((y * 100 + mo) * 100 + d) * 100 + h) * 100 + mi;
  }

  function displayCreatedAt(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
      return DateUtils.formatDisplayDateTime(value);
    }
    if (typeof value === "string" && value.trim()) return value;
    return "-";
  }

  var recentNotifs = myNotifs
    .slice()
    .sort(function (a, b) {
      return toSortableTime(b.createdAt) - toSortableTime(a.createdAt);
    })
    .slice(0, 10);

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

  function handleNotifClick(ntf) {
    if (!ntf.isRead) Actions.markNotificationRead(ntf.id);
    setIsOpen(false);
  }

  function handleReadAll() {
    var result = Actions.markAllNotificationsRead(userId);
    if (result) setIsOpen(false);
  }

  function handleOpenAll() {
    setIsOpen(false);
    Actions.navigate("notifications");
  }

  var popupNode = isOpen ? (
    <div
      className="bg-white rounded-2xl shadow-xl border border-[var(--border)] max-h-[24rem] overflow-y-auto slide-up"
      style={popupStyle || undefined}
    >
      <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-3 bg-slate-50/80 sticky top-0 z-10">
        <div className="min-w-0">
          <span className="font-bold text-sm text-slate-800 block">
            اعلان‌ها
          </span>
          {unreadCount > 0 && (
            <span className="text-xs text-[var(--primary)]">
              {unreadCount + " خوانده نشده"}
            </span>
          )}
        </div>
        <button
          onClick={handleReadAll}
          disabled={unreadCount === 0}
          className={
            "text-xs font-semibold transition-colors " +
            (unreadCount === 0
              ? "text-slate-300 cursor-not-allowed"
              : "text-blue-600 hover:text-blue-700")
          }
        >
          خواندن همه
        </button>
      </div>

      {recentNotifs.length === 0 ? (
        <div className="p-6 text-center text-slate-400 text-sm">
          اعلانی وجود ندارد
        </div>
      ) : (
        recentNotifs.map(function (ntf) {
          return (
            <button
              key={ntf.id}
              onClick={function () {
                handleNotifClick(ntf);
              }}
              className={
                "w-full text-right px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition-colors " +
                (!ntf.isRead ? "bg-blue-50/40" : "")
              }
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={
                    "material-symbols-outlined text-lg leading-none mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center " +
                    (colorMap[ntf.type] || "text-slate-500 bg-slate-100")
                  }
                >
                  {iconMap[ntf.type] || "info"}
                </span>
                <div className="flex-1 min-w-0">
                  <p
                    className={
                      "text-sm text-slate-700 leading-6 " +
                      (!ntf.isRead ? "font-semibold" : "")
                    }
                  >
                    {ntf.message}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {displayCreatedAt(ntf.createdAt)}
                  </p>
                </div>
                {!ntf.isRead && (
                  <div className="w-2 h-2 bg-[var(--primary)] rounded-full mt-2 flex-shrink-0" />
                )}
              </div>
            </button>
          );
        })
      )}

      <div className="px-4 py-3 border-t border-[var(--border)] bg-white sticky bottom-0">
        <button
          onClick={handleOpenAll}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          مشاهده همه اعلان‌ها
        </button>
      </div>
    </div>
  ) : null;

  var renderedPopupNode =
    popupNode &&
    portalRootRef.current &&
    typeof ReactDOM !== "undefined" &&
    ReactDOM.createPortal
      ? ReactDOM.createPortal(popupNode, portalRootRef.current)
      : popupNode;

  return (
    <div
      className="relative"
      ref={dropdownRef}
      style={{ zIndex: "var(--z-notifications)" }}
    >
      <button
        ref={buttonRef}
        onClick={function () {
          setIsOpen(!isOpen);
        }}
        className="focus-ring relative p-2 rounded-xl bg-white hover:bg-slate-50 transition-colors"
        aria-label="اعلان‌ها"
      >
        <span className="material-symbols-outlined text-[1.25rem] text-slate-600 leading-none">
          notifications
        </span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center font-bold border border-white">
            {unreadCount > 9 ? "+9" : unreadCount}
          </span>
        )}
      </button>
      {renderedPopupNode}
    </div>
  );
}
