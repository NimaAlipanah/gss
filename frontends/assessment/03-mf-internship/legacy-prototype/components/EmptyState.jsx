// ===================== EMPTY STATE =====================

function EmptyState({ icon = "inbox", title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 md:py-16 text-center px-4">
      <div className="w-16 h-16 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex items-center justify-center mb-4 border border-blue-100 shadow-sm">
        <span className="material-symbols-outlined text-3xl text-blue-500">
          {icon}
        </span>
      </div>
      <h3 className="font-bold text-slate-800 text-base md:text-lg mb-1.5">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
