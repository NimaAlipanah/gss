// ===================== MODAL =====================

function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
  footer,
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
}) {
  React.useEffect(
    function () {
      if (!closeOnEscape) return undefined;
      const handleEsc = function (e) {
        if (e.key === "Escape") onClose();
      };
      if (open) document.addEventListener("keydown", handleEsc);
      return function () {
        document.removeEventListener("keydown", handleEsc);
      };
    },
    [open, closeOnEscape, onClose],
  );

  React.useEffect(
    function () {
      if (!open) return undefined;
      var prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return function () {
        document.body.style.overflow = prev;
      };
    },
    [open],
  );

  if (!open) return null;
  const sizes = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };
  var node = React.createElement(
    "div",
    {
      className: "modal-backdrop",
      onClick: function (e) {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      },
      role: "dialog",
      "aria-modal": true,
      "aria-label": title,
    },
    React.createElement(
      "div",
      {
        className:
          "bg-white rounded-2xl overflow-hidden shadow-2xl border border-[var(--border)] w-full mx-auto " +
          sizes[size] +
          " max-h-[92vh] max-h-[92dvh] flex flex-col slide-up",
      },
      React.createElement(
        "div",
        {
          className:
            "flex items-center justify-between gap-3 flex-wrap px-4 md:px-6 py-3.5 border-b border-[var(--border)] bg-slate-50/70 rounded-t-2xl shrink-0",
        },
        React.createElement(
          "h2",
          { className: "font-bold text-slate-900 text-base md:text-lg" },
          title,
        ),
        showCloseButton
          ? React.createElement(
              "button",
              {
                type: "button",
                onClick: onClose,
                className:
                  "focus-ring w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center",
                "aria-label": "بستن",
              },
              React.createElement("span", { className: "material-symbols-outlined" }, "close"),
            )
          : null,
      ),
      React.createElement(
        "div",
        { className: "px-4 md:px-6 py-4 md:py-5 overflow-y-auto flex-1 min-h-0" },
        children,
      ),
      footer
        ? React.createElement(
            "div",
            {
              className:
                "px-4 md:px-6 py-3.5 border-t border-[var(--border)] flex flex-wrap justify-end gap-2.5 bg-slate-50/60 rounded-b-2xl shrink-0",
            },
            footer,
          )
        : null,
    ),
  );

  // portal به body تا fixed نسبت به viewport وسط‌چین شود (نه والد transform‌دار)
  var portalApi =
    (typeof ReactDOM !== "undefined" && ReactDOM) ||
    (typeof window !== "undefined" && window.ReactDOM) ||
    null;
  if (portalApi && portalApi.createPortal && typeof document !== "undefined") {
    return portalApi.createPortal(node, document.body);
  }
  return node;
}

// ===================== CONFIRM MODAL =====================

function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "تأیید",
  variant = "danger",
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>
            انصراف
          </Btn>
          <Btn
            variant={variant}
            onClick={function () {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Btn>
        </>
      }
    >
      <p className="text-slate-700 text-sm leading-relaxed">{message}</p>
    </Modal>
  );
}
