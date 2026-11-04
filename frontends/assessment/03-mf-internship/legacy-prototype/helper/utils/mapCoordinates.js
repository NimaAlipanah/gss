// ===================== MAP COORDINATES HELPERS =====================

var DEFAULT_MAP_CENTER = { lat: 35.6892, lng: 51.3890 };

function parseCoordinatePair(rawLat, rawLng) {
  var lat = Number(rawLat);
  var lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: lat, lng: lng };
}

function extractCoordinatesFromMapLink(mapLink) {
  var link = String(mapLink || '').trim();
  if (!link) return null;

  var patterns = [
    /[?&]q=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /[?&]ll=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/,
    /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/
  ];

  for (var i = 0; i < patterns.length; i++) {
    var match = link.match(patterns[i]);
    if (!match) continue;
    var parsed = parseCoordinatePair(match[1], match[2]);
    if (parsed) return parsed;
  }
  return null;
}

function resolveMapCoordinates(mapLink, mapLat, mapLng) {
  var direct = parseCoordinatePair(mapLat, mapLng);
  if (direct) return direct;
  return extractCoordinatesFromMapLink(mapLink);
}

function buildMapLinkFromCoordinates(lat, lng) {
  var latText = Number(lat).toFixed(6);
  var lngText = Number(lng).toFixed(6);
  return 'https://www.google.com/maps?q=' + encodeURIComponent(latText + ',' + lngText);
}

function formatCoordinateDisplay(value) {
  var num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(4);
}

function hasViewableMapLocation(mapLink, mapLat, mapLng) {
  if (resolveMapCoordinates(mapLink, mapLat, mapLng)) return true;
  var link = String(mapLink || '').trim();
  return /^https?:\/\//i.test(link);
}

function loadLeafletAssets() {
  return new Promise(function (resolve, reject) {
    if (typeof window !== 'undefined' && window.L && typeof window.L.map === 'function') {
      resolve(window.L);
      return;
    }
    if (typeof document === 'undefined') {
      reject(new Error('document unavailable'));
      return;
    }

    function waitForLeaflet(attemptsLeft) {
      if (window.L && typeof window.L.map === 'function') {
        resolve(window.L);
        return;
      }
      if (attemptsLeft <= 0) {
        reject(new Error('leaflet load timeout'));
        return;
      }
      setTimeout(function () { waitForLeaflet(attemptsLeft - 1); }, 80);
    }

    if (!document.getElementById('leaflet-css')) {
      var link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    var existingScript = document.getElementById('leaflet-js');
    if (existingScript) {
      waitForLeaflet(40);
      return;
    }

    var script = document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = function () { waitForLeaflet(40); };
    script.onerror = function () { reject(new Error('leaflet script failed')); };
    document.head.appendChild(script);
  });
}
