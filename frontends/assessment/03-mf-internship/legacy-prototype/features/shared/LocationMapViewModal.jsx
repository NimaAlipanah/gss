// ===================== LOCATION MAP VIEW MODAL (READ-ONLY) =====================

function LocationMapViewModal(props) {
  var open = !!props.open;
  var onClose = props.onClose || function () {};
  var mapLat = props.mapLat;
  var mapLng = props.mapLng;
  var mapLink = props.mapLink;
  var title = props.title || 'موقعیت ثبت‌شده';

  var coords = resolveMapCoordinates(mapLink, mapLat, mapLng);
  var externalLink = String(mapLink || '').trim() || (coords ? buildMapLinkFromCoordinates(coords.lat, coords.lng) : '');

  var mapHostRef = React.useRef(null);
  var mapRef = React.useRef(null);
  var markerRef = React.useRef(null);

  var _loading = React.useState(false);
  var mapLoading = _loading[0];
  var setMapLoading = _loading[1];

  var _error = React.useState('');
  var mapError = _error[0];
  var setMapError = _error[1];

  var fa = Formatters && Formatters.toPersianDigits
    ? Formatters.toPersianDigits
    : function (v) { return v; };

  function destroyMap() {
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
    markerRef.current = null;
  }

  React.useEffect(function () {
    if (!open) {
      destroyMap();
      return undefined;
    }
    if (!coords) {
      setMapLoading(false);
      setMapError('');
      return undefined;
    }

    setMapLoading(true);
    setMapError('');
    var cancelled = false;

    loadLeafletAssets()
      .then(function (L) {
        if (cancelled || !mapHostRef.current) return;
        destroyMap();
        var map = L.map(mapHostRef.current, {
          zoomControl: true,
          attributionControl: true,
          dragging: true,
          scrollWheelZoom: true,
        }).setView([coords.lat, coords.lng], 16);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);

        markerRef.current = L.marker([coords.lat, coords.lng]).addTo(map);
        mapRef.current = map;
        setMapLoading(false);
        setTimeout(function () {
          if (mapRef.current) mapRef.current.invalidateSize();
        }, 120);
      })
      .catch(function () {
        if (cancelled) return;
        setMapLoading(false);
        setMapError('بارگذاری نقشه ناموفق بود.');
      });

    return function () {
      cancelled = true;
      destroyMap();
    };
  }, [open, coords ? coords.lat : null, coords ? coords.lng : null]);

  function openExternalMap() {
    if (!externalLink) return;
    window.open(externalLink, '_blank', 'noopener,noreferrer');
  }

  return React.createElement(Modal, {
    open: open,
    onClose: onClose,
    title: title,
    size: 'lg',
    footer: React.createElement(React.Fragment, null,
      externalLink && React.createElement(Btn, { variant: 'outline', icon: 'open_in_new', onClick: openExternalMap }, 'باز کردن در نقشه'),
      React.createElement(Btn, { variant: 'secondary', onClick: onClose }, 'بستن')
    )
  },
    React.createElement('div', { className: 'space-y-3' },
      coords && React.createElement('div', { className: 'relative rounded-xl border border-slate-200 overflow-hidden bg-slate-100' },
        React.createElement('div', { ref: mapHostRef, className: 'h-[320px] w-full z-0' }),
        mapLoading && React.createElement('div', {
          className: 'absolute inset-0 z-[700] flex items-center justify-center bg-white/70 text-sm text-slate-600'
        },
          React.createElement('span', { className: 'material-symbols-outlined animate-spin mr-2' }, 'progress_activity'),
          'در حال بارگذاری نقشه…'
        )
      ),
      coords && React.createElement('div', {
        className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 flex flex-wrap gap-3'
      },
        React.createElement('span', null, 'عرض جغرافیایی: ', React.createElement('strong', null, fa(formatCoordinateDisplay(coords.lat)))),
        React.createElement('span', null, 'طول جغرافیایی: ', React.createElement('strong', null, fa(formatCoordinateDisplay(coords.lng))))
      ),
      !coords && React.createElement('div', { className: 'rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900' },
        'مختصات قابل نمایش روی نقشه یافت نشد؛ می‌توانید از دکمه «باز کردن در نقشه» استفاده کنید.'
      ),
      externalLink && React.createElement('div', { className: 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 break-all' },
        React.createElement('span', { className: 'text-slate-500' }, 'لینک: '), externalLink
      ),
      mapError && React.createElement('p', { className: 'text-xs text-red-600' }, mapError)
    )
  );
}
