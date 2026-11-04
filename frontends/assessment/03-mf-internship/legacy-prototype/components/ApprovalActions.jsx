// ===================== APPROVAL ACTIONS =====================
// Standard action buttons for approval workflow pages

function ApprovalActions({
  requestId,
  request,
  currentUserId,
  itemId,
  scope = "request",
  onActionComplete,
}) {
  var _useState = React.useState(null);
  var activeAction = _useState[0];
  var setActiveAction = _useState[1];

  var _useState2 = React.useState("");
  var comment = _useState2[0];
  var setComment = _useState2[1];

  var submitLockRef = React.useRef(false);
  var requestRenderToken = [
    String(requestId || ""),
    String((request && request.status) || ""),
    String((request && request.currentLevel) || ""),
    String((request && request.updatedAt) || ""),
  ].join(":");

  if (!request || !requestId) return null;

  React.useEffect(
    function () {
      setActiveAction(null);
      setComment("");
      submitLockRef.current = false;
    },
    [requestRenderToken],
  );

  var curLevel = request.currentLevel;
  var curLevelData = request.levels[curLevel];
  var isAssignedToMe = curLevelData && curLevelData.userId === currentUserId;
  var isCurrentLevelActionable =
    curLevelData &&
    (curLevelData.status === "pending" || curLevelData.status === "viewed");
  var slaStartAt =
    request.type === "timing_permission"
      ? request.submittedAt || request.createdAt
      : curLevelData && curLevelData.assignedAt;
  var slaExpired = !!(
    request.type === "timing_permission" &&
    slaStartAt &&
    DateUtils.hoursElapsedSince(slaStartAt) >=
      (SLA_HOURS.timing_permission || 24)
  );
  var canAct =
    isAssignedToMe &&
    isCurrentLevelActionable &&
    (request.status === "in_progress" || request.status === "returned") &&
    !slaExpired &&
    !(scope === "item" && !itemId);

  var canRecall = false;
  if (request.status === "in_progress" && curLevel > 0) {
    var prevLevel = request.levels[curLevel - 1];
    if (
      prevLevel &&
      prevLevel.userId === currentUserId &&
      prevLevel.status === "approved" &&
      !curLevelData.viewedAt
    ) {
      canRecall = true;
    }
  }

  function handleAction(action) {
    if (submitLockRef.current) return;
    if (action === "recall") {
      submitLockRef.current = true;
      try {
        var recallResult = Actions.recallFromLevel(requestId, currentUserId);
        if (recallResult && recallResult.success && onActionComplete) {
          onActionComplete(action, recallResult);
        }
      } finally {
        submitLockRef.current = false;
      }
      return;
    }
    setActiveAction(action);
    setComment("");
  }

  function handleConfirm() {
    if (submitLockRef.current) return;

    var trimmedComment = String(comment || "").trim();
    var result = null;
    var useItemScope =
      scope === "item" &&
      request &&
      request.type === "timing_permission";

    if (useItemScope && !itemId) {
      Actions.showToast("item selection is required", "error");
      return;
    }

    if (activeAction === "reject" && !trimmedComment) {
      Actions.showToast("لطفا دلیل رد را وارد کنید", "error");
      return;
    }
    if (activeAction === "return" && !trimmedComment) {
      Actions.showToast("لطفا دلیل بازگردانی را وارد کنید", "error");
      return;
    }

    submitLockRef.current = true;
    try {
      if (activeAction === "approve") {
        result = useItemScope
          ? Actions.approveTimingPermissionItem(
              requestId,
              itemId,
              currentUserId,
              comment,
            )
          : Actions.approveAtLevel(requestId, currentUserId, comment);
      } else if (activeAction === "reject") {
        result = useItemScope
          ? Actions.rejectTimingPermissionItem(
              requestId,
              itemId,
              currentUserId,
              comment,
            )
          : Actions.rejectAtLevel(requestId, currentUserId, comment);
      } else if (activeAction === "return") {
        result = useItemScope
          ? Actions.returnTimingPermissionItem(
              requestId,
              itemId,
              currentUserId,
              comment,
            )
          : Actions.returnForCorrection(requestId, currentUserId, comment);
      }

      if (!result) return;

      setActiveAction(null);
      setComment("");
      if (onActionComplete) onActionComplete(activeAction, result);
    } finally {
      submitLockRef.current = false;
    }
  }

  function handleCancel() {
    if (submitLockRef.current) return;
    setActiveAction(null);
    setComment("");
  }

  var actionLabels = {
    approve: {
      label: "تایید و ارسال",
      icon: "check_circle",
      color: "bg-green-600 hover:bg-green-700",
    },
    reject: {
      label: "رد درخواست",
      icon: "cancel",
      color: "bg-red-600 hover:bg-red-700",
    },
    return: {
      label: "بازگردانی جهت اصلاح",
      icon: "undo",
      color: "bg-orange-500 hover:bg-orange-600",
    },
  };

  if (activeAction) {
    var actionInfo = actionLabels[activeAction];
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <MIcon icon={actionInfo.icon} className="text-lg" />
          {actionInfo.label}
        </div>
        <textarea
          value={comment}
          onChange={function (e) {
            setComment(e.target.value);
          }}
          placeholder={
            activeAction === "approve"
              ? "توضیحات (اختیاری)"
              : "دلیل را وارد کنید (الزامی)"
          }
          className="focus-ring w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm resize-none outline-none bg-white"
          rows={3}
        />
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={handleCancel}
            className="focus-ring px-4 py-2 text-sm border border-slate-300 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={
              "focus-ring px-4 py-2 text-sm text-white rounded-xl transition-colors " +
              actionInfo.color
            }
          >
            تایید
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {slaExpired && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          مهلت ۲۴ ساعته بررسی این درخواست از زمان ثبت مدیر به پایان رسیده است و
          دیگر قابل اقدام نیست.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {canAct && (
          <button
            type="button"
            onClick={function () {
              handleAction("approve");
            }}
            className="focus-ring flex items-center gap-1 px-4 py-2 text-sm text-white bg-green-600 hover:bg-green-700 rounded-xl transition-colors"
          >
            <MIcon icon="check_circle" className="text-base" />
            تایید و ارسال
          </button>
        )}
        {canAct && (
          <button
            type="button"
            onClick={function () {
              handleAction("return");
            }}
            className="focus-ring flex items-center gap-1 px-4 py-2 text-sm text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-colors"
          >
            <MIcon icon="undo" className="text-base" />
            بازگردانی جهت اصلاح
          </button>
        )}
        {canAct && (
          <button
            type="button"
            onClick={function () {
              handleAction("reject");
            }}
            className="focus-ring flex items-center gap-1 px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors"
          >
            <MIcon icon="cancel" className="text-base" />
            رد درخواست
          </button>
        )}
        {canRecall && (
          <button
            type="button"
            onClick={function () {
              handleAction("recall");
            }}
            className="focus-ring flex items-center gap-1 px-4 py-2 text-sm text-white bg-purple-600 hover:bg-purple-700 rounded-xl transition-colors"
          >
            <MIcon icon="replay" className="text-base" />
            بازگردانی از کارتابل
          </button>
        )}
      </div>
    </div>
  );
}
