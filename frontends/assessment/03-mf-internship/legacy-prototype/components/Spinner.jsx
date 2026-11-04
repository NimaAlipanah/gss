// ===================== SPINNER =====================

function Spinner(props) {
  var size = props && props.size === 'sm' ? 'text-2xl' : 'text-4xl';
  return React.createElement(
    'div',
    {
      className:
        'flex items-center justify-center py-12 text-slate-400 ' +
        (props && props.className ? props.className : ''),
    },
    React.createElement('span', { className: 'material-symbols-outlined animate-spin ' + size }, 'progress_activity'),
  );
}
