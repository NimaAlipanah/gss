// ===================== ALERT =====================

function Alert(props) {
  var variant = (props && props.variant) || 'info';
  var className = (props && props.className) || '';
  var children = props && props.children;

  var styles = {
    info: 'border-blue-200 bg-blue-50 text-blue-900',
    error: 'border-red-200 bg-red-50 text-red-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };

  var icons = {
    info: 'info',
    error: 'error',
    warning: 'warning',
    success: 'check_circle',
  };

  return React.createElement(
    'div',
    {
      className:
        'rounded-xl border px-4 py-3 text-sm flex items-start gap-3 ' +
        (styles[variant] || styles.info) +
        (className ? ' ' + className : ''),
      role: variant === 'error' ? 'alert' : 'status',
    },
    React.createElement('span', { className: 'material-symbols-outlined text-lg shrink-0' }, icons[variant] || icons.info),
    React.createElement('div', { className: 'flex-1 leading-6' }, children),
  );
}
