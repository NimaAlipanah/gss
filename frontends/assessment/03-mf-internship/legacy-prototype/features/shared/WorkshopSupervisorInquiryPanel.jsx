// ===================== WORKSHOP SUPERVISOR — استعلام / اختصاص نقش =====================

function WorkshopSupervisorInquiryPanel(props) {
  var inquiryOnly = !!(props && props.inquiryOnly);
  var candidates = (props && Array.isArray(props.candidates)) ? props.candidates : [];
  var personnelId = String((props && props.personnelId) || "").trim();
  var onPersonnelChange = props && props.onPersonnelChange;
  var nationalId = String((props && props.nationalId) || "").replace(/\D/g, "").slice(0, 10);
  var onNationalIdChange = props && props.onNationalIdChange;
  var nationalIdReadOnly = !!(props && props.nationalIdReadOnly);
  var disabled = !!(props && props.disabled);
  var error = props && props.error;
  var onCandidatesRefresh = props && props.onCandidatesRefresh;
  var onInquiryChange = props && props.onInquiryChange;
  var importMajor = props && props.importMajor;
  var importPosition = props && props.importPosition;
  var selectLabel = (props && props.selectLabel) || "انتخاب سرپرست کارگاه از فهرست";
  var fa = Formatters && Formatters.toPersianDigits ? Formatters.toPersianDigits : function (v) { return v; };

  var _inquiry = React.useState(null);
  var inquiry = _inquiry[0];
  var setInquiry = _inquiry[1];
  var _loading = React.useState(false);
  var loading = _loading[0];
  var setLoading = _loading[1];

  var selectOptions = React.useMemo(function () {
    if (inquiryOnly) return [];
    return candidates.map(function (p) {
      return {
        value: String(p.personnelId || p.id || ""),
        label: p.displayLabel || p.fullName || String(p.personnelId || ""),
      };
    }).filter(function (opt) { return opt.value; });
  }, [candidates, inquiryOnly]);

  function inquiryOutcome(data) {
    if (!data) return "not_found";
    if (data.inquiryOutcome) return String(data.inquiryOutcome);
    if (data.hasWorkshopExpertRole) return "has_role";
    if (data.status === "not_found") return "not_found";
    if (data.status === "found_in_base_entity") return "found_no_role";
    if (data.status === "found_in_school" && data.hasWorkshopExpertRole) return "has_role";
    if (data.status === "found_in_school") return "found_no_role";
    return "not_found";
  }

  function notifyInquiry(data) {
    if (typeof onInquiryChange === "function") onInquiryChange(data || null);
  }

  function findCandidate(pid) {
    return candidates.find(function (p) {
      return String(p.personnelId || p.id || "") === String(pid || "");
    }) || null;
  }

  function handleSelectChange(pid) {
    var nextId = String(pid || "").trim();
    var cand = findCandidate(nextId);
    if (onPersonnelChange) onPersonnelChange(nextId, cand);
    if (cand && onNationalIdChange) {
      var candNat = String(cand.nationalId || cand.natCode || "").replace(/\D/g, "").slice(0, 10);
      if (candNat) onNationalIdChange(candNat);
    }
    setInquiry(null);
    notifyInquiry(null);
  }

  function refreshCandidates() {
    if (typeof onCandidatesRefresh !== "function") return Promise.resolve(candidates);
    return Promise.resolve(onCandidatesRefresh()).catch(function () { return candidates; });
  }

  function handleInquire() {
    if (!/^\d{10}$/.test(nationalId)) {
      Actions.showToast("کد ملی سرپرست کارگاه باید ۱۰ رقم باشد.", "warning");
      return;
    }
    if (typeof LocationSupervisorApi === "undefined") {
      Actions.showToast("سرویس استعلام در دسترس نیست.", "error");
      return;
    }
    setLoading(true);
    setInquiry(null);
    notifyInquiry(null);
    LocationSupervisorApi.inquire(nationalId)
      .then(function (data) {
        setInquiry(data || null);
        notifyInquiry(data || null);
        var outcome = inquiryOutcome(data);
        if (outcome === "has_role") {
          Actions.showToast("نقش سرپرست کارگاه تأیید شد.", "success");
        } else if (outcome === "found_no_role") {
          Actions.showToast("شخص یافت شد — برای ادامه نقش سرپرست کارگاه را اختصاص دهید.", "info");
        }
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || "خطا در استعلام", "error");
      })
      .finally(function () { setLoading(false); });
  }

  function handleImport() {
    if (typeof LocationSupervisorApi === "undefined") return;
    setLoading(true);
    LocationSupervisorApi.importToSchool({
      nationalId: nationalId,
      major: importMajor || "",
      position: importPosition || "سرپرست کارگاه",
    })
      .then(function () {
        if (!inquiryOnly) return refreshCandidates();
      })
      .then(function () {
        return LocationSupervisorApi.inquire(nationalId);
      })
      .then(function (data) {
        setInquiry(data || null);
        notifyInquiry(data || null);
        if (inquiryOutcome(data) === "has_role") {
          Actions.showToast("نقش سرپرست کارگاه اختصاص یافت.", "success");
        }
      })
      .catch(function (err) {
        Actions.showToast((err && err.message) || "خطا در اختصاص نقش", "error");
      })
      .finally(function () { setLoading(false); });
  }

  var selectedCandidate = !inquiryOnly && personnelId ? findCandidate(personnelId) : null;
  var outcome = inquiryOutcome(inquiry);
  var canAssignRole = inquiry && (outcome === "found_no_role" || inquiry.canImport === true) && outcome !== "has_role";

  var resultToneClass = outcome === "has_role"
    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
    : outcome === "found_no_role"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-slate-200 bg-white text-slate-700";

  var resultTitle = outcome === "has_role"
    ? "نقش دارد — آماده تأیید محل کارورزی"
    : outcome === "found_no_role"
      ? "کاربر یافت شد ولی نقش سرپرست کارگاه ندارد"
      : inquiry
        ? "کاربر یافت نشد"
        : "";

  return React.createElement("div", { className: "space-y-4" },
    !inquiryOnly && React.createElement(Select, {
      label: selectLabel,
      value: personnelId,
      onChange: handleSelectChange,
      options: selectOptions,
      disabled: disabled || loading,
      error: error,
      placeholder: selectOptions.length ? "یک سرپرست کارگاه انتخاب کنید…" : "هنوز سرپرست کارگاهی ثبت نشده — با استعلام اضافه کنید",
    }),
    !inquiryOnly && selectedCandidate
      ? React.createElement("div", { className: "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900" },
          React.createElement("div", { className: "font-semibold" }, selectedCandidate.fullName || selectedCandidate.displayLabel),
          selectedCandidate.nationalId
            ? React.createElement("div", { className: "text-xs mt-1 opacity-80" }, "کد ملی: ", fa(selectedCandidate.nationalId))
            : null
        )
      : null,
    React.createElement("div", { className: "rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-3" },
      React.createElement("div", { className: "text-xs font-semibold text-slate-700" },
        inquiryOnly ? "استعلام کد ملی سرپرست کارگاه ثبت‌شده توسط هنرجو" : "افزودن سرپرست کارگاه جدید (در صورت نبودن در فهرست)"
      ),
      inquiryOnly && React.createElement("p", { className: "text-xs text-slate-600 leading-6" },
        "ابتدا استعلام بگیرید. اگر شخص در پایگاه اشخاص باشد ولی نقش نداشته باشد، با دکمه زیر نقش سرپرست کارگاه را به او اختصاص دهید."
      ),
      React.createElement("div", { className: "grid grid-cols-1 sm:grid-cols-3 gap-3 items-end" },
        React.createElement(Input, {
          label: "کد ملی سرپرست کارگاه",
          value: nationalId,
          onChange: function (v) {
            if (nationalIdReadOnly) return;
            var digits = String(v || "").replace(/\D/g, "").slice(0, 10);
            if (onNationalIdChange) onNationalIdChange(digits);
            setInquiry(null);
            notifyInquiry(null);
          },
          readOnly: disabled || nationalIdReadOnly,
          maxLength: 10,
          placeholder: "۱۰ رقم",
        }),
        !disabled && React.createElement(Btn, {
          variant: "secondary",
          icon: "search",
          disabled: loading || nationalId.length !== 10,
          onClick: handleInquire,
        }, loading ? "در حال استعلام…" : "استعلام"),
        !disabled && canAssignRole
          ? React.createElement(Btn, {
              variant: "primary",
              icon: "person_add",
              disabled: loading,
              onClick: handleImport,
            }, "اختصاص نقش سرپرست کارگاه")
          : null
      ),
      inquiry
        ? React.createElement("div", { className: "rounded-lg border px-3 py-2 text-sm " + resultToneClass },
            resultTitle && React.createElement("div", { className: "font-semibold" }, resultTitle),
            React.createElement("div", { className: "mt-1 opacity-90" }, inquiry.message),
            inquiry.fullName
              ? React.createElement("div", { className: "text-xs mt-1 opacity-80" }, inquiry.fullName)
              : null
          )
        : null
    ),
    !inquiryOnly && React.createElement("p", { className: "text-xs text-slate-500 leading-relaxed" },
      "ابتدا از فهرست سرپرستان کارگاه ثبت‌شده انتخاب کنید. اگر فرد در سامانه نیست، با استعلام و «افزودن سرپرست کارگاه» وارد کنید و سپس از فهرست انتخاب نمایید."
    )
  );
}
