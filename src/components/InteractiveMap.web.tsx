import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useMapStore, type Coordinate, type MarkerData } from '@/store/useMapStore';
import { calculateDistanceInKm } from '@/utils/haversine';
import {
  buildEsriSatelliteLeafletHtml,
  type EsriLeafletMarkerItem,
  type EsriLeafletSyncPayload,
  type WebMapLayerType,
} from '@/utils/esriLeafletHtml';

export interface InteractiveMapProps {
  onMarkerPress?: (marker: MarkerData) => void;
  enableAddMarkerOnPress?: boolean;
  mapType?: WebMapLayerType;
  onMapTypeChange?: (nextType: WebMapLayerType) => void;
}

type IncomingInteractiveMessage =
  | { type: 'MAP_READY' }
  | { type: 'SELECT_MARKER'; id: string }
  | { type: 'MAP_CLICK'; latitude: number; longitude: number };

const extractInteractiveMapErrorMessage = (
  error: unknown,
  fallback: string
): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const parseIncomingInteractiveMessage = (
  rawData: unknown
): IncomingInteractiveMessage | null => {
  try {
    const parsed: unknown =
      typeof rawData === 'string' ? JSON.parse(rawData) : rawData;

    if (!isRecord(parsed) || typeof parsed.type !== 'string') {
      return null;
    }

    if (parsed.type === 'MAP_READY') {
      return { type: 'MAP_READY' };
    }

    if (
      parsed.type === 'SELECT_MARKER' &&
      typeof parsed.id === 'string' &&
      parsed.id.trim().length > 0
    ) {
      return { type: 'SELECT_MARKER', id: parsed.id };
    }

    if (
      parsed.type === 'MAP_CLICK' &&
      typeof parsed.latitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.longitude)
    ) {
      return {
        type: 'MAP_CLICK',
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      };
    }

    return null;
  } catch (error: unknown) {
    console.error(
      'Gagal mengurai pesan postMessage InteractiveMap web:',
      extractInteractiveMapErrorMessage(error, 'Format pesan peta tidak valid.')
    );
    return null;
  }
};

export function InteractiveMap({
  onMarkerPress,
  enableAddMarkerOnPress = true,
  mapType,
  onMapTypeChange,
}: InteractiveMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const mapReadyRef = useRef<boolean>(false);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [internalMapType, setInternalMapType] = useState<WebMapLayerType>('hybrid');

  const activeMapType = mapType ?? internalMapType;

  const currentLocation = useMapStore((state) => state.currentLocation);
  const markers = useMapStore((state) => state.markers);
  const addMarker = useMapStore((state) => state.addMarker);

  const centerLat = currentLocation?.latitude ?? -7.9666;
  const centerLon = currentLocation?.longitude ?? 112.6326;

  const initialHtml = useMemo(
    () => buildEsriSatelliteLeafletHtml(-7.9666, 112.6326, 15, 'hybrid'),
    []
  );

  const leafletMarkers = useMemo<EsriLeafletMarkerItem[]>(
    () =>
      markers.map((marker, index) => ({
        id: marker.id,
        title: `Laporan #${index + 1}`,
        subtitle: `${marker.coordinate.latitude.toFixed(4)}, ${marker.coordinate.longitude.toFixed(4)}`,
        color: '#C94A4A',
        symbol: String(index + 1),
        latitude: marker.coordinate.latitude,
        longitude: marker.coordinate.longitude,
      })),
    [markers]
  );

  const postMapTypeToIframe = useCallback((nextType: WebMapLayerType) => {
    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow || !mapReadyRef.current) {
      return;
    }

    try {
      targetWindow.postMessage({ type: 'SET_MAP_TYPE', mapType: nextType }, '*');
    } catch (error: unknown) {
      console.error(
        'Gagal mengganti mode layer InteractiveMap web:',
        extractInteractiveMapErrorMessage(error, 'Penggantian layer peta gagal.')
      );
    }
  }, []);

  const handleToggleMapType = useCallback(() => {
    const nextType: WebMapLayerType =
      activeMapType === 'hybrid' ? 'standard' : 'hybrid';
    if (mapType === undefined) {
      setInternalMapType(nextType);
    }
    onMapTypeChange?.(nextType);
  }, [activeMapType, mapType, onMapTypeChange]);

  const syncMapToIframe = useCallback(
    (forceFly = false) => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow || !mapReadyRef.current) {
        return;
      }

      const selectedMarker = markers.find((item) => item.id === selectedMarkerId);
      const center = selectedMarker
        ? selectedMarker.coordinate
        : { latitude: centerLat, longitude: centerLon };

      const payload: EsriLeafletSyncPayload = {
        center,
        userLocation: currentLocation,
        markers: leafletMarkers,
        selectedMarkerId,
        shouldFlyToCenter: forceFly,
      };

      try {
        targetWindow.postMessage({ type: 'SYNC_MAP', payload }, '*');
      } catch (error: unknown) {
        console.error(
          'Gagal mengirim pembaruan ke iframe InteractiveMap web:',
          extractInteractiveMapErrorMessage(error, 'Sinkronisasi iframe gagal.')
        );
      }
    },
    [centerLat, centerLon, currentLocation, leafletMarkers, markers, selectedMarkerId]
  );

  useEffect(() => {
    syncMapToIframe(false);
  }, [syncMapToIframe]);

  useEffect(() => {
    postMapTypeToIframe(activeMapType);
  }, [activeMapType, postMapTypeToIframe]);

  const activeMapTypeRef = useRef<WebMapLayerType>(activeMapType);
  const addMarkerRef = useRef(addMarker);
  const enableAddMarkerOnPressRef = useRef(enableAddMarkerOnPress);
  const markersRef = useRef<MarkerData[]>(markers);
  const onMarkerPressRef = useRef(onMarkerPress);
  const postMapTypeToIframeRef = useRef(postMapTypeToIframe);
  const syncMapToIframeRef = useRef(syncMapToIframe);

  activeMapTypeRef.current = activeMapType;
  addMarkerRef.current = addMarker;
  enableAddMarkerOnPressRef.current = enableAddMarkerOnPress;
  markersRef.current = markers;
  onMarkerPressRef.current = onMarkerPress;
  postMapTypeToIframeRef.current = postMapTypeToIframe;
  syncMapToIframeRef.current = syncMapToIframe;

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    let isMounted = true;

    const handleMessage = (event: MessageEvent) => {
      if (!isMounted || event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      const data = parseIncomingInteractiveMessage(event.data);
      if (!data) {
        return;
      }

      if (data.type === 'MAP_READY') {
        mapReadyRef.current = true;
        postMapTypeToIframeRef.current(activeMapTypeRef.current);
        syncMapToIframeRef.current(true);
        return;
      }

      if (data.type === 'SELECT_MARKER') {
        setSelectedMarkerId(data.id);
        const matched = markersRef.current.find((item) => item.id === data.id);
        if (matched) {
          onMarkerPressRef.current?.(matched);
        }
        return;
      }

      if (data.type === 'MAP_CLICK' && enableAddMarkerOnPressRef.current) {
        const newMarker: MarkerData = {
          id: `marker-${Date.now()}`,
          coordinate: {
            latitude: data.latitude,
            longitude: data.longitude,
          },
          timestamp: Date.now(),
        };
        addMarkerRef.current(newMarker);
        setSelectedMarkerId(newMarker.id);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      isMounted = false;
      mapReadyRef.current = false;
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  const handleSimulateAddMarker = () => {
    if (!enableAddMarkerOnPress) return;

    const offsetLat = (Math.random() - 0.5) * 0.01;
    const offsetLon = (Math.random() - 0.5) * 0.01;

    const coordinate: Coordinate = {
      latitude: centerLat + offsetLat,
      longitude: centerLon + offsetLon,
    };

    const newMarker: MarkerData = {
      id: `marker-${Date.now()}`,
      coordinate,
      timestamp: Date.now(),
    };

    addMarker(newMarker);
    setSelectedMarkerId(newMarker.id);
  };

  return (
    <View style={styles.container}>
      <View style={styles.iframeContainer}>
        <iframe
          ref={iframeRef}
          srcDoc={initialHtml}
          onLoad={() => {
            mapReadyRef.current = true;
            postMapTypeToIframe(activeMapType);
            syncMapToIframe(true);
          }}
          style={{
            border: 'none',
            width: '100%',
            height: '100%',
            display: 'block',
          }}
          title="Civic Pulse Hybrid Satellite Map"
        />
      </View>

      <View style={styles.overlayPanel}>
        <View style={styles.headerRow}>
          <Text style={styles.panelTitle}>Marker Laporan ({markers.length})</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.layerToggleBtn}
              onPress={handleToggleMapType}
              accessibilityRole="button"
              accessibilityLabel={
                activeMapType === 'hybrid'
                  ? 'Mode peta Satelit aktif, ketuk untuk beralih ke Peta standar'
                  : 'Mode peta standar aktif, ketuk untuk beralih ke Satelit'
              }
            >
              <Text style={styles.layerToggleText}>
                {activeMapType === 'hybrid' ? 'Satelit' : 'Peta'}
              </Text>
            </TouchableOpacity>
            {enableAddMarkerOnPress && (
              <TouchableOpacity
                style={styles.addBtn}
                onPress={handleSimulateAddMarker}
              >
                <Text style={styles.addBtnText}>+ Tambah Titik</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {markers.length === 0 ? (
          <Text style={styles.emptyText}>
            Belum ada marker laporan. Klik peta atau pilih Tambah Titik untuk simulasi penambahan laporan.
          </Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.markerList}>
            {markers.map((marker, index) => {
              const distanceKm = currentLocation
                ? calculateDistanceInKm(currentLocation, marker.coordinate)
                : null;

              return (
                <TouchableOpacity
                  key={marker.id}
                  style={[
                    styles.markerCard,
                    selectedMarkerId === marker.id && styles.markerCardSelected,
                  ]}
                  onPress={() => {
                    setSelectedMarkerId(marker.id);
                    onMarkerPress?.(marker);
                  }}
                >
                  <Text style={styles.markerCardTitle}>Laporan #{index + 1}</Text>
                  <Text style={styles.markerCardCoord}>
                    {marker.coordinate.latitude.toFixed(4)}, {marker.coordinate.longitude.toFixed(4)}
                  </Text>
                  {distanceKm !== null && (
                    <Text style={styles.markerCardDistance}>
                      {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(2)} km`}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minWidth: 0,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  iframeContainer: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  overlayPanel: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 5,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    fontWeight: '700',
    fontSize: 14,
    color: '#1E2925',
  },
  layerToggleBtn: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  layerToggleText: {
    color: '#235347',
    fontWeight: '700',
    fontSize: 12,
  },
  addBtn: {
    backgroundColor: '#2F6F5E',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  emptyText: {
    fontSize: 12,
    color: '#64746F',
    fontStyle: 'italic',
  },
  markerList: {
    flexDirection: 'row',
    marginTop: 4,
  },
  markerCard: {
    backgroundColor: '#F6F8F7',
    borderRadius: 12,
    padding: 10,
    marginRight: 10,
    minWidth: 120,
    borderWidth: 1,
    borderColor: '#DCE5E1',
  },
  markerCardSelected: {
    backgroundColor: '#EFF4F2',
    borderColor: '#2F6F5E',
  },
  markerCardTitle: {
    fontWeight: '700',
    fontSize: 12,
    color: '#1E2925',
  },
  markerCardCoord: {
    fontSize: 11,
    color: '#64746F',
    marginVertical: 2,
  },
  markerCardDistance: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2F6F5E',
  },
});
