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

export const ESRI_WORLD_IMAGERY_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export const ESRI_BOUNDARIES_PLACES_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export const ESRI_TILE_ATTRIBUTION = 'Tiles &copy; Esri';

export const buildEsriSatelliteLeafletHtml = (
  initialLatitude: number,
  initialLongitude: number,
  initialZoom = 14
): string => {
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
      background: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .leaflet-control-zoom {
      border: 1px solid rgba(15, 23, 42, 0.25) !important;
      border-radius: 10px !important;
      overflow: hidden;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45) !important;
      margin: 14px !important;
    }
    .leaflet-control-zoom a {
      background-color: rgba(255, 255, 255, 0.96) !important;
      color: #0f172a !important;
      width: 36px !important;
      height: 36px !important;
      line-height: 36px !important;
      font-size: 18px !important;
      font-weight: 700 !important;
      border-bottom: 1px solid #e2e8f0 !important;
      transition: background-color 0.15s ease;
    }
    .leaflet-control-zoom a:last-child {
      border-bottom: none !important;
    }
    .leaflet-control-zoom a:hover {
      background-color: #e0f2fe !important;
      color: #0369a1 !important;
    }
    .leaflet-control-attribution {
      background: rgba(15, 23, 42, 0.78) !important;
      color: #e2e8f0 !important;
      font-size: 11px !important;
      padding: 3px 8px !important;
      border-radius: 6px !important;
      margin: 0 0 10px 10px !important;
      backdrop-filter: blur(4px);
    }
    .leaflet-control-attribution a {
      color: #7dd3fc !important;
    }
    .cp-marker-pin {
      width: 30px;
      height: 30px;
      border-radius: 9999px;
      border: 3px solid #ffffff;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(15, 23, 42, 0.4);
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
      width: 36px;
      height: 36px;
      font-size: 15px;
      border: 3px solid #ffffff;
      box-shadow: 0 0 0 5px rgba(56, 189, 248, 0.55), 0 5px 16px rgba(0, 0, 0, 0.75);
      transform: scale(1.08);
    }
    .cp-user-dot-wrap {
      width: 22px;
      height: 22px;
      border-radius: 9999px;
      background: rgba(56, 189, 248, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 12px rgba(14, 165, 233, 0.7);
    }
    .cp-user-dot {
      width: 13px;
      height: 13px;
      border-radius: 9999px;
      background: #0284c7;
      border: 2.5px solid #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    }
    .cp-tooltip {
      background: rgba(15, 23, 42, 0.92) !important;
      color: #f8fafc !important;
      border: 1px solid rgba(255, 255, 255, 0.22) !important;
      border-radius: 8px !important;
      padding: 5px 9px !important;
      font-size: 12px !important;
      font-weight: 600 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45) !important;
    }
    .cp-tooltip::before {
      border-top-color: rgba(15, 23, 42, 0.92) !important;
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

      function escapeHtml(text) {
        return String(text)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function initMap() {
        if (typeof L === 'undefined') {
          return;
        }

        map = L.map('map', {
          center: [${initialLatitude}, ${initialLongitude}],
          zoom: ${initialZoom},
          zoomControl: false,
          attributionControl: false
        });

        L.control.zoom({ position: 'topleft' }).addTo(map);
        L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);

        L.tileLayer('${ESRI_WORLD_IMAGERY_TILE_URL}', {
          maxZoom: 19,
          attribution: '${ESRI_TILE_ATTRIBUTION}'
        }).addTo(map);

        L.tileLayer('${ESRI_BOUNDARIES_PLACES_TILE_URL}', {
          maxZoom: 19,
          opacity: 0.92
        }).addTo(map);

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
            var size = isSelected ? 36 : 30;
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
            iconSize: [22, 22],
            iconAnchor: [11, 11]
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
          var targetZoom = payload.selectedMarkerId ? Math.max(map.getZoom(), 15) : map.getZoom();
          map.flyTo([payload.center.latitude, payload.center.longitude], targetZoom, {
            duration: 0.45
          });
        }

        lastSelectedId = payload.selectedMarkerId || null;
      }

      window.addEventListener('message', function (event) {
        if (!event.data || event.data.type !== 'SYNC_MAP') {
          return;
        }
        applySync(event.data.payload);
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
