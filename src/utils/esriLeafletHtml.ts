export type WebMapLayerType = 'hybrid' | 'standard';

export interface EsriLeafletMarkerItem {
  id: string;
  title: string;
  subtitle: string;
  color: string;
  symbol: string;
  latitude: number;
  longitude: number;
}

export interface EsriLeafletSyncPayload {
  center: {
    latitude: number;
    longitude: number;
  };
  userLocation: {
    latitude: number;
    longitude: number;
  } | null;
  markers: EsriLeafletMarkerItem[];
  selectedMarkerId: string | null;
  shouldFlyToCenter: boolean;
}

export const GOOGLE_HYBRID_TILE_URL =
  'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}&hl=id';

export const GOOGLE_STANDARD_TILE_URL =
  'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=id';

export const GOOGLE_TILE_SUBDOMAINS = ['0', '1', '2', '3'] as const;

export const GOOGLE_TILE_ATTRIBUTION = 'Map data &copy; Google';

export const CARTO_VOYAGER_FALLBACK_TILE_URL =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

export const CARTO_FALLBACK_ATTRIBUTION =
  '&copy; OpenStreetMap &copy; CARTO';

const TRANSPARENT_TILE_DATA_URI =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export const buildEsriSatelliteLeafletHtml = (
  initialLatitude: number,
  initialLongitude: number,
  initialZoom = 15,
  initialMapType: WebMapLayerType = 'hybrid'
): string => {
  const safeInitialType: WebMapLayerType =
    initialMapType === 'standard' ? 'standard' : 'hybrid';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link
    rel="stylesheet"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    crossorigin=""
    onerror="this.onerror=null;this.href='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';"
  />
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body, #map {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${safeInitialType === 'standard' ? '#F6F8F7' : '#0F172A'};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .leaflet-control-zoom {
      border: 1px solid #DCE5E1 !important;
      border-radius: 12px !important;
      overflow: hidden;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.18) !important;
      margin: 14px 0 0 14px !important;
    }
    .leaflet-control-zoom a {
      background-color: rgba(255, 255, 255, 0.96) !important;
      color: #235347 !important;
      width: 36px !important;
      height: 36px !important;
      line-height: 36px !important;
      font-size: 18px !important;
      font-weight: 700 !important;
      border-bottom: 1px solid #DCE5E1 !important;
      transition: background-color 0.15s ease;
    }
    .leaflet-control-zoom a:last-child {
      border-bottom: none !important;
    }
    .leaflet-control-zoom a:hover {
      background-color: #EFF4F2 !important;
      color: #2F6F5E !important;
    }
    .leaflet-control-attribution {
      background: rgba(30, 41, 37, 0.72) !important;
      color: #EFF4F2 !important;
      font-size: 10px !important;
      padding: 2px 7px !important;
      border-radius: 8px !important;
      margin: 0 0 8px 10px !important;
      backdrop-filter: blur(4px);
    }
    .leaflet-control-attribution a {
      color: #CBE7DB !important;
    }
    .cp-marker-pin {
      width: 32px;
      height: 32px;
      border-radius: 9999px;
      border: 3px solid #ffffff;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55), 0 0 0 1.5px rgba(15, 23, 42, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
      cursor: pointer;
    }
    .cp-marker-pin:hover {
      transform: scale(1.12);
    }
    .cp-marker-pin-selected {
      width: 38px;
      height: 38px;
      font-size: 15px;
      border: 3px solid #ffffff;
      box-shadow: 0 0 0 5px rgba(47, 111, 94, 0.45), 0 5px 16px rgba(0, 0, 0, 0.65);
      transform: scale(1.08);
    }
    .cp-user-dot-wrap {
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      background: rgba(47, 111, 94, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 12px rgba(47, 111, 94, 0.65);
    }
    .cp-user-dot {
      width: 13px;
      height: 13px;
      border-radius: 9999px;
      background: #2F6F5E;
      border: 2.5px solid #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    }
    .cp-tooltip {
      background: rgba(30, 41, 37, 0.92) !important;
      color: #F6F8F7 !important;
      border: 1px solid rgba(255, 255, 255, 0.2) !important;
      border-radius: 10px !important;
      padding: 5px 10px !important;
      font-size: 12px !important;
      font-weight: 600 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35) !important;
    }
    .cp-tooltip::before {
      border-top-color: rgba(30, 41, 37, 0.92) !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <script>
    (function () {
      var map = null;
      var markersLayer = null;
      var userMarker = null;
      var lastSelectedId = null;
      var hybridLayer = null;
      var standardLayer = null;
      var fallbackLayer = null;
      var activeBaseLayer = null;
      var activeMapType = '${safeInitialType}';
      var tileErrorCount = 0;
      var isUsingFallback = false;

      function escapeHtml(text) {
        return String(text)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function attachTileResilience(layer) {
        layer.on('tileload', function () {
          tileErrorCount = 0;
        });

        layer.on('tileerror', function () {
          if (!map || isUsingFallback || activeBaseLayer !== layer) {
            return;
          }
          tileErrorCount += 1;
          if (tileErrorCount >= 6) {
            isUsingFallback = true;
            if (activeBaseLayer && map.hasLayer(activeBaseLayer)) {
              map.removeLayer(activeBaseLayer);
            }
            activeBaseLayer = fallbackLayer;
            fallbackLayer.addTo(map);
          }
        });
      }

      function setMapType(nextType) {
        var resolvedType = nextType === 'standard' ? 'standard' : 'hybrid';
        activeMapType = resolvedType;

        if (!map || !hybridLayer || !standardLayer) {
          return;
        }

        var nextLayer = resolvedType === 'standard' ? standardLayer : hybridLayer;
        tileErrorCount = 0;
        isUsingFallback = false;

        if (activeBaseLayer && activeBaseLayer !== nextLayer && map.hasLayer(activeBaseLayer)) {
          map.removeLayer(activeBaseLayer);
        }

        if (!map.hasLayer(nextLayer)) {
          nextLayer.addTo(map);
        }

        activeBaseLayer = nextLayer;
        var mapEl = document.getElementById('map');
        if (mapEl) {
          mapEl.style.background = resolvedType === 'standard' ? '#F6F8F7' : '#0F172A';
        }
      }

      function initMap() {
        if (typeof L === 'undefined') {
          return;
        }

        map = L.map('map', {
          center: [${initialLatitude}, ${initialLongitude}],
          zoom: ${initialZoom},
          minZoom: 4,
          maxZoom: 21,
          zoomSnap: 1,
          zoomControl: false,
          attributionControl: false
        });

        L.control.zoom({ position: 'topleft' }).addTo(map);
        L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);

        hybridLayer = L.tileLayer('${GOOGLE_HYBRID_TILE_URL}', {
          subdomains: ['0', '1', '2', '3'],
          maxNativeZoom: 20,
          maxZoom: 21,
          errorTileUrl: '${TRANSPARENT_TILE_DATA_URI}',
          attribution: '${GOOGLE_TILE_ATTRIBUTION}'
        });

        standardLayer = L.tileLayer('${GOOGLE_STANDARD_TILE_URL}', {
          subdomains: ['0', '1', '2', '3'],
          maxNativeZoom: 20,
          maxZoom: 21,
          errorTileUrl: '${TRANSPARENT_TILE_DATA_URI}',
          attribution: '${GOOGLE_TILE_ATTRIBUTION}'
        });

        fallbackLayer = L.tileLayer('${CARTO_VOYAGER_FALLBACK_TILE_URL}', {
          subdomains: 'abcd',
          maxNativeZoom: 19,
          maxZoom: 21,
          errorTileUrl: '${TRANSPARENT_TILE_DATA_URI}',
          attribution: '${CARTO_FALLBACK_ATTRIBUTION}'
        });

        attachTileResilience(hybridLayer);
        attachTileResilience(standardLayer);

        setMapType(activeMapType);

        markersLayer = L.layerGroup().addTo(map);

        map.on('click', function (event) {
          window.parent.postMessage(
            {
              type: 'MAP_CLICK',
              latitude: event.latlng.lat,
              longitude: event.latlng.lng
            },
            '*'
          );
        });

        map.on('moveend', function () {
          var center = map.getCenter();
          window.parent.postMessage(
            {
              type: 'MAP_CENTER_CHANGED',
              latitude: center.lat,
              longitude: center.lng
            },
            '*'
          );
        });

        window.parent.postMessage({ type: 'MAP_READY' }, '*');
      }

      function applySync(payload) {
        if (!map || !markersLayer || !payload) {
          return;
        }

        markersLayer.clearLayers();

        var items = Array.isArray(payload.markers) ? payload.markers : [];
        for (var i = 0; i < items.length; i += 1) {
          (function (item) {
            var isSelected = payload.selectedMarkerId === item.id;
            var size = isSelected ? 38 : 32;
            var pinClass = isSelected
              ? 'cp-marker-pin cp-marker-pin-selected'
              : 'cp-marker-pin';

            var icon = L.divIcon({
              className: '',
              html:
                '<div class="' +
                pinClass +
                '" style="background-color:' +
                escapeHtml(item.color) +
                ';">' +
                escapeHtml(item.symbol) +
                '</div>',
              iconSize: [size, size],
              iconAnchor: [size / 2, size / 2]
            });

            var marker = L.marker([item.latitude, item.longitude], { icon: icon });
            marker.bindTooltip(
              escapeHtml(item.title) +
                (item.subtitle ? ' - ' + escapeHtml(item.subtitle) : ''),
              {
                direction: 'top',
                offset: [0, -14],
                className: 'cp-tooltip'
              }
            );

            marker.on('click', function (e) {
              if (e && e.originalEvent) {
                e.originalEvent.stopPropagation();
              }
              window.parent.postMessage(
                { type: 'SELECT_MARKER', id: item.id },
                '*'
              );
            });

            marker.addTo(markersLayer);
          })(items[i]);
        }

        if (payload.userLocation) {
          var userIcon = L.divIcon({
            className: '',
            html: '<div class="cp-user-dot-wrap"><div class="cp-user-dot"></div></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });

          if (!userMarker) {
            userMarker = L.marker(
              [payload.userLocation.latitude, payload.userLocation.longitude],
              { icon: userIcon, interactive: false }
            ).addTo(map);
          } else {
            userMarker.setLatLng([
              payload.userLocation.latitude,
              payload.userLocation.longitude
            ]);
          }
        }

        if (
          payload.center &&
          (payload.shouldFlyToCenter || payload.selectedMarkerId !== lastSelectedId)
        ) {
          var targetZoom = payload.selectedMarkerId ? Math.max(map.getZoom(), 16) : map.getZoom();
          map.flyTo([payload.center.latitude, payload.center.longitude], targetZoom, {
            duration: 0.45
          });
        }

        lastSelectedId = payload.selectedMarkerId || null;
      }

      window.addEventListener('message', function (event) {
        if (!event.data || typeof event.data.type !== 'string') {
          return;
        }
        if (event.data.type === 'SYNC_MAP') {
          applySync(event.data.payload);
          return;
        }
        if (event.data.type === 'SET_MAP_TYPE') {
          setMapType(event.data.mapType);
          return;
        }
        if (
          event.data.type === 'RECENTER_MAP' &&
          map &&
          typeof event.data.latitude === 'number' &&
          typeof event.data.longitude === 'number'
        ) {
          var recenterZoom = Math.max(map.getZoom(), 15);
          map.flyTo([event.data.latitude, event.data.longitude], recenterZoom, {
            duration: 0.45
          });
        }
      });

      if (typeof L === 'undefined') {
        var fallbackScript = document.createElement('script');
        fallbackScript.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
        fallbackScript.onload = initMap;
        document.body.appendChild(fallbackScript);
      } else {
        initMap();
      }
    })();
  </script>
</body>
</html>`;
};
