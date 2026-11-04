// ===================== BUTTON =====================

function Btn({
  children,
  onClick,
  variant = "primary",
  size = "md",
  disabled,
  icon,
  className = "",
  type = "button",
}) {
  const base =
    "focus-ring inline-flex items-center justify-center gap-2 font-semibold rounded-xl border transition-all duration-200 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer active:scale-[0.985]";
  const variants = {
    primary:
      "bg-[var(--primary)] text-white border-[var(--primary)] hover:brightness-95 shadow-sm",
    secondary:
      "bg-white text-slate-700 border-[var(--border)] hover:bg-slate-50 hover:border-[var(--border-strong)]",
    danger: "bg-red-600 text-white border-red-600 hover:bg-red-700 shadow-sm",
    warning:
      "bg-amber-500 text-white border-amber-500 hover:bg-amber-600 shadow-sm",
    success:
      "bg-green-600 text-white border-green-600 hover:bg-green-700 shadow-sm",
    ghost:
      "bg-transparent text-slate-600 border-transparent hover:bg-slate-100 hover:text-slate-800",
    outline:
      "bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--border-strong)] hover:brightness-95",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs min-h-[34px]",
    md: "px-4 py-2 text-sm min-h-[40px]",
    lg: "px-5 py-2.5 text-base min-h-[46px]",
  };
  const resolvedVariant =
    variant === "primary" && type === "submit" ? "success" : variant;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${variants[resolvedVariant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      aria-label={typeof children === "string" ? children : undefined}
    >
      {icon && (
        <span className="material-symbols-outlined text-base leading-none">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}
