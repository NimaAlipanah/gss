// ===================== BADGE =====================

function Badge({ children, variant = "default", className = "" }) {
  const variants = {
    default: "badge-tone-default",
    primary: "badge-tone-primary",
    success: "badge-tone-success",
    warning: "badge-tone-warning",
    danger: "badge-tone-danger",
    purple: "badge-tone-purple",
    teal: "badge-tone-teal",
    info: "badge-tone-info",
  };
  const content =
    typeof Formatters !== "undefined" &&
    Formatters.formatDigits &&
    (typeof children === "string" || typeof children === "number")
      ? Formatters.formatDigits(children)
      : children;
  return (
    <span
      className={`status-badge text-xs ${variants[variant] || variants.default} ${className}`}
    >
      {content}
    </span>
  );
}

// ===================== STATUS BADGE =====================

function StatusBadge({ status }) {
  const variantMap = {
    approved: "success",
    rejected: "danger",
    submitted: "success",
    draft: "default",
    in_progress: "purple",
    completed: "teal",
    certified: "success",
    pending: "warning",
    pending_approval: "warning",
    pending_region: "warning",
    pending_province: "warning",
    pending_hq: "warning",
    recalled: "purple",
    returned: "warning",
    viewed: "info",
    cancelled: "default",
    waiting: "default",
    registered: "info",
    viewed_by_supervisor: "info",
  };
  const label =
    APPROVAL_STATUS_LABELS[status] || STATUS_LABELS[status] || status;
  return <Badge variant={variantMap[status] || "default"}>{label}</Badge>;
}
