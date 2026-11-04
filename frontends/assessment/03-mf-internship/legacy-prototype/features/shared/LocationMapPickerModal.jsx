// ===================== LOCATION MAP PICKER MODAL =====================

function LocationMapPickerModal(props) {
  var open = !!props.open;
  var onClose = props.onClose || function () {};
  var onConfirm = props.onConfirm || function () {};
  var initial = resolveMapCoordinates(props.mapLink, props.mapLat, props.mapLng) || DEFAULT_MAP_CENTER;

  var mapHostRef = React.useRef(null);
  var mapRef = React.useRef(null);
  var moveHandlerRef = React.useRef(null);

  var _draft = React.useState({ lat: initial.lat, lng: initial.lng });
  var draft = _draft[0];
  var setDraft = _draft[1];

  var _search = React.useState('');
  var searchQuery = _search[0];
  var setSearchQuery = _search[1];

  var _searching = React.useState(false);
  var searching = _searching[0];
  var setSearching = _searching[1];

  var _loading = React.useState(false);
  var mapLoading = _loading[0];
  var setMapLoading = _loading[1];

  var _locating = React.useState(false);
  var locating = _locating[0];
  var setLocating = _locating[1];

  var _error = React.useState('');
  var mapError = _error[0];
  var setMapError = _error[1];

  var fa = Formatters && Formatters.toPersianDigits
    ? Formatters.toPersianDigits
    : function (v) { return v; };

  function syncCenterFromMap() {
    var map = mapRef.current;
    if (!map) return;
    var center = map.getCenter();
    setDraft({ lat: center.lat, lng: center.lng });
  }

  function flyToCoordinates(lat, lng, zoomLevel) {
    var map = mapRef.current;
    if (!map) {
      setDraft({ lat: lat, lng: lng });
      return;
    }
    map.flyTo([lat, lng], typeof zoomLevel === 'number' ? zoomLevel : Math.max(map.getZoom(), 15), { duration: 0.45 });
    setDraft({ lat: lat, lng: lng });
  }

  function destroyMap() {
    var map = mapRef.current;
    if (map && moveHandlerRef.current) {
      map.off('moveend', moveHandlerRef.current);
    }
    if (map) {
      map.remove();
      mapRef.current = null;
    }
    moveHandlerRef.current = null;
  }

  React.useEffect(function () {
    if (!open) {
      destroyMap();
      return undefined;
    }

    var start = resolveMapCoordinates(props.mapLink, props.mapLat, props.mapLng) || DEFAULT_MAP_CENTER;
    setDraft({ lat: start.lat, lng: start.lng });
    setSearchQuery('');
    setMapError('');
    setMapLoading(true);

    var cancelled = false;
    loadLeafletAssets()
      .then(function (L) {
        if (cancelled || !mapHostRef.current) return;
        destroyMap();
        var map = L.map(mapHostRef.current, {
          zoomControl: false,
          attributionControl: true,
        }).setView([start.lat, start.lng], 14);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);

        var onMoveEnd = function () { syncCenterFromMap(); };
        moveHandlerRef.current = onMoveEnd;
        map.on('moveend', onMoveEnd);
        mapRef.current = map;
        setMapLoading(false);
        setTimeout(function () {
          if (mapRef.current) mapRef.current.invalidateSize();
        }, 120);
      })
      .catch(function () {
        if (cancelled) return;
        setMapLoading(false);
        setMapError('بارگذاری نقشه ناموفق بود. اتصال اینترنت را بررسی کنید.');
      });

    return function () {
      cancelled = true;
      destroyMap();
    };
  }, [open, props.mapLat, props.mapLng, props.mapLink]);

  function handleSearchSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    var query = String(searchQuery || '').trim();
    if (!query) return;
    setSearching(true);
    setMapError('');
    fetch(
      'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ir&q='
        + encodeURIComponent(query),
      { headers: { 'Accept-Language': 'fa', 'User-Agent': 'InternshipLocationForm/1.0' } }
    )
      .then(function (res) { return res.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) {
          setMapError('نتیجه‌ای برای این جستجو یافت نشد.');
          return;
        }
        var hit = rows[0];
        flyToCoordinates(Number(hit.lat), Number(hit.lon), 16);
      })
      .catch(function () {
        setMapError('جستجوی آدرس ناموفق بود.');
      })
      .finally(function () {
        setSearching(false);
      });
  }

  function handleUseCurrentLocation() {
    if (!window.navigator || !window.navigator.geolocation) {
      setMapError('مرورگر از موقعیت‌یابی پشتیبانی نمی‌کند.');
      return;
    }
    setLocating(true);
    setMapError('');
    window.navigator.geolocation.getCurrentPosition(
      function (pos) {
        flyToCoordinates(pos.coords.latitude, pos.coords.longitude, 16);
        setLocating(false);
      },
      function () {
        setLocating(false);
        setMapError('دریافت موقعیت فعلی ناموفق بود.');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  function handleConfirm() {
    onConfirm({
      lat: Number(draft.lat.toFixed(6)),
      lng: Number(draft.lng.toFixed(6)),
      mapLink: buildMapLinkFromCoordinates(draft.lat, draft.lng),
    });
    onClose();
  }

  function handleZoom(delta) {
    var map = mapRef.current;
    if (!map) return;
    map.setZoom(map.getZoom() + delta);
  }

  return React.createElement(Modal, {
    open: open,
    onClose: onClose,
    title: 'انتخاب موقعیت روی نقشه',
    size: 'lg',
    footer: React.createElement(React.Fragment, null,
      React.createElement(Btn, { variant: 'secondary', onClick: onClose }, 'لغو'),
      React.createElement(Btn, { icon: 'check', onClick: handleConfirm }, 'ثبت موقعیت')
    )
  },
    React.createElement('div', { className: 'space-y-3' },
      React.createElement('form', { onSubmit: handleSearchSubmit, className: 'relative' },
        React.createElement('span', {
          className: 'material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px] pointer-events-none'
        }, 'search'),
        React.createElement('input', {
          type: 'text',
          value: searchQuery,
          onChange: function (e) { setSearchQuery(e.target.value); },
          placeholder: 'جستجوی آدرس یا نام خیابان',
          className: 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-200'
        })
      ),
      React.createElement('div', { className: 'relative rounded-xl border border-slate-200 overflow-hidden bg-slate-100' },
        React.createElement('div', { ref: mapHostRef, className: 'h-[360px] w-full z-0' }),
        React.createElement('div', {
          className: 'pointer-events-none absolute inset-0 z-[500] flex items-center justify-center'
        },
          React.createElement('span', {
            className: 'material-symbols-outlined text-[42px] text-blue-600 drop-shadow-md -mt-6'
          }, 'location_on')
        ),
        React.createElement('div', { className: 'absolute bottom-3 left-3 z-[600] flex flex-col gap-1' },
          React.createElement('button', {
            type: 'button',
            onClick: function () { handleZoom(1); },
            className: 'w-9 h-9 rounded-lg bg-white border border-slate-200 shadow text-slate-700 hover:bg-slate-50'
          }, '+'),
          React.createElement('button', {
            type: 'button',
            onClick: function () { handleZoom(-1); },
            className: 'w-9 h-9 rounded-lg bg-white border border-slate-200 shadow text-slate-700 hover:bg-slate-50'
          }, '−')
        ),
        mapLoading && React.createElement('div', {
          className: 'absolute inset-0 z-[700] flex items-center justify-center bg-white/70 text-sm text-slate-600'
        },
          React.createElement('span', { className: 'material-symbols-outlined animate-spin mr-2' }, 'progress_activity'),
          'در حال بارگذاری نقشه…'
        )
      ),
      React.createElement('div', {
        className: 'rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700'
      },
        React.createElement('div', { className: 'flex flex-wrap items-center gap-3' },
          React.createElement('span', null, 'عرض جغرافیایی: ', React.createElement('strong', null, fa(formatCoordinateDisplay(draft.lat)))),
          React.createElement('span', null, 'طول جغرافیایی: ', React.createElement('strong', null, fa(formatCoordinateDisplay(draft.lng))))
        ),
        React.createElement('button', {
          type: 'button',
          onClick: handleUseCurrentLocation,
          disabled: locating,
          className: 'inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60'
        },
          React.createElement('span', { className: 'material-symbols-outlined text-sm' }, locating ? 'progress_activity' : 'my_location'),
          locating ? 'در حال دریافت…' : 'موقعیت فعلی'
        )
      ),
      mapError && React.createElement('p', { className: 'text-xs text-red-600' }, mapError),
      React.createElement('p', { className: 'text-xs text-slate-500 leading-6' }, 'پین وسط نقشه ثابت است؛ با جابه‌جایی نقشه، موقعیت دقیق را تنظیم کنید.')
    )
  );
}
