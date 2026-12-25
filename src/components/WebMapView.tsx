import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import type { ReportItem, SeverityLevel } from '../types/report';
import { calculateDistanceInKm, type Coordinate } from '../utils/haversine';
import {
  buildEsriSatelliteLeafletHtml,
  type EsriLeafletMarkerItem,
  type EsriLeafletSyncPayload,
  type WebMapLayerType,
} from '../utils/esriLeafletHtml';

const DEFAULT_COORDINATE: Coordinate = {
  latitude: -7.9666,
  longitude: 112.6326,
};

type IncomingMapMessage =
  | { type: 'MAP_READY' }
  | { type: 'SELECT_MARKER'; id: string }
  | { type: 'MAP_CLICK'; latitude: number; longitude: number }
  | { type: 'MAP_CENTER_CHANGED'; latitude: number; longitude: number };

export interface WebMapViewProps {
  reports: ReportItem[];
  selectedReport: ReportItem | null;
  userLocation: Coordinate | null;
  onSelectReport: (report: ReportItem) => void;
  onClearSelection?: () => void;
  onCenterChange?: (coordinate: Coordinate) => void;
  isPickingLocation?: boolean;
  showOverlayPanel?: boolean;
  mapType?: WebMapLayerType;
  recenterNonce?: number;
  recenterCoordinate?: Coordinate | null;
}

const extractWebMapErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const parseIncomingMapMessage = (rawData: unknown): IncomingMapMessage | null => {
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

    if (
      parsed.type === 'MAP_CENTER_CHANGED' &&
      typeof parsed.latitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.longitude)
    ) {
      return {
        type: 'MAP_CENTER_CHANGED',
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      };
    }

    return null;
  } catch (error: unknown) {
    console.error(
      'Gagal mengurai pesan postMessage peta web:',
      extractWebMapErrorMessage(error, 'Format pesan peta tidak valid.')
    );
    return null;
  }
};

const getSeverityColor = (severity: SeverityLevel): string => {
  switch (severity) {
    case 'Tinggi':
      return '#C93B3B';
    case 'Sedang':
      return '#D97706';
    default:
      return '#2F6F5E';
  }
};

const getSeveritySymbol = (severity: SeverityLevel): string => {
  switch (severity) {
    case 'Tinggi':
      return '!';
    case 'Sedang':
      return 'S';
    default:
      return 'R';
  }
};

export const WebMapView = ({
  reports,
  selectedReport,
  userLocation,
  onSelectReport,
  onClearSelection,
  onCenterChange,
  isPickingLocation = false,
  showOverlayPanel = true,
  mapType = 'hybrid',
  recenterNonce = 0,
  recenterCoordinate = null,
}: WebMapViewProps) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const mapReadyRef = useRef<boolean>(false);
  const previousUserCoordRef = useRef<string>('');
  const lastRecenterNonceRef = useRef<number>(recenterNonce);

  const originCoordinate = useMemo<Coordinate>(
    () => userLocation ?? DEFAULT_COORDINATE,
    [userLocation]
  );

  const initialHtml = useMemo(
    () =>
      buildEsriSatelliteLeafletHtml(
        DEFAULT_COORDINATE.latitude,
        DEFAULT_COORDINATE.longitude,
        15,
        'hybrid'
      ),
    []
  );

  const markers = useMemo<EsriLeafletMarkerItem[]>(
    () =>
      reports.map((report) => ({
        id: report.id,
        title: report.title,
        subtitle: report.severity,
        color: getSeverityColor(report.severity),
        symbol: getSeveritySymbol(report.severity),
        latitude: report.coordinate.latitude,
        longitude: report.coordinate.longitude,
      })),
    [reports]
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
        'Gagal mengganti mode layer peta web:',
        extractWebMapErrorMessage(error, 'Penggantian layer peta gagal.')
      );
    }
  }, []);

  const syncMapToIframe = useCallback(
    (forceFly = false) => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow || !mapReadyRef.current) {
        return;
      }

      const center = selectedReport ? selectedReport.coordinate : originCoordinate;
      const userCoordKey = `${originCoordinate.latitude.toFixed(5)},${originCoordinate.longitude.toFixed(5)}`;
      const userLocationChanged =
        !selectedReport && previousUserCoordRef.current !== userCoordKey;

      if (userLocationChanged) {
        previousUserCoordRef.current = userCoordKey;
      }

      const payload: EsriLeafletSyncPayload = {
        center,
        userLocation: originCoordinate,
        markers,
        selectedMarkerId:
          !isPickingLocation && selectedReport ? selectedReport.id : null,
        shouldFlyToCenter: !isPickingLocation && (forceFly || userLocationChanged),
      };

      try {
        targetWindow.postMessage({ type: 'SYNC_MAP', payload }, '*');
      } catch (error: unknown) {
        console.error(
          'Gagal mengirim pembaruan ke iframe peta web:',
          extractWebMapErrorMessage(error, 'Sinkronisasi iframe peta gagal.')
        );
      }
    },
    [isPickingLocation, markers, originCoordinate, selectedReport]
  );

  useEffect(() => {
    syncMapToIframe(false);
  }, [syncMapToIframe]);

  useEffect(() => {
    postMapTypeToIframe(mapType);
  }, [mapType, postMapTypeToIframe]);

  useEffect(() => {
    if (recenterNonce === lastRecenterNonceRef.current) {
      return;
    }
    lastRecenterNonceRef.current = recenterNonce;

    const targetWindow = iframeRef.current?.contentWindow;
    if (!targetWindow || !mapReadyRef.current) {
      return;
    }

    const targetCoord = recenterCoordinate ?? originCoordinate;

    try {
      targetWindow.postMessage(
        {
          type: 'RECENTER_MAP',
          latitude: targetCoord.latitude,
          longitude: targetCoord.longitude,
        },
        '*'
      );
    } catch (error: unknown) {
      console.error(
        'Gagal memusatkan kamera peta web ke lokasi pengguna:',
        extractWebMapErrorMessage(error, 'Pemusatan peta web gagal.')
      );
    }
  }, [originCoordinate, recenterCoordinate, recenterNonce]);

  const reportsRef = useRef<ReportItem[]>(reports);
  const onSelectReportRef = useRef(onSelectReport);
  const onClearSelectionRef = useRef(onClearSelection);
  const onCenterChangeRef = useRef(onCenterChange);
  const isPickingLocationRef = useRef(isPickingLocation);
  const mapTypeRef = useRef<WebMapLayerType>(mapType);
  const syncMapToIframeRef = useRef(syncMapToIframe);
  const postMapTypeToIframeRef = useRef(postMapTypeToIframe);

  reportsRef.current = reports;
  onSelectReportRef.current = onSelectReport;
  onClearSelectionRef.current = onClearSelection;
  onCenterChangeRef.current = onCenterChange;
  isPickingLocationRef.current = isPickingLocation;
  mapTypeRef.current = mapType;
  syncMapToIframeRef.current = syncMapToIframe;
  postMapTypeToIframeRef.current = postMapTypeToIframe;

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    let isMounted = true;

    const handleMessage = (event: MessageEvent) => {
      if (!isMounted || event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      const data = parseIncomingMapMessage(event.data);
      if (!data) {
        return;
      }

      if (data.type === 'MAP_READY') {
        mapReadyRef.current = true;
        postMapTypeToIframeRef.current(mapTypeRef.current);
        syncMapToIframeRef.current(true);
        return;
      }

      if (data.type === 'MAP_CENTER_CHANGED') {
        onCenterChangeRef.current?.({
          latitude: data.latitude,
          longitude: data.longitude,
        });
        return;
      }

      if (data.type === 'SELECT_MARKER') {
        if (isPickingLocationRef.current) {
          return;
        }
        const matched = reportsRef.current.find((item) => item.id === data.id);
        if (matched) {
          onSelectReportRef.current(matched);
        }
        return;
      }

      if (data.type === 'MAP_CLICK') {
        if (isPickingLocationRef.current) {
          return;
        }
        onClearSelectionRef.current?.();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      isMounted = false;
      mapReadyRef.current = false;
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.mapFrameWrapper}>
        <iframe
          ref={iframeRef}
          title="Civic Pulse Hybrid Satellite Map"
          srcDoc={initialHtml}
          onLoad={() => {
            mapReadyRef.current = true;
            postMapTypeToIframe(mapType);
            syncMapToIframe(true);
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
          }}
        />
      </View>

      {showOverlayPanel && (
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Daftar Laporan Sekitar</Text>
            <Text style={styles.panelCount}>{reports.length} Laporan</Text>
          </View>

          <ScrollView
            style={styles.reportList}
            contentContainerStyle={styles.reportListContent}
            showsVerticalScrollIndicator={false}
          >
            {reports.map((report) => {
              const distanceKm = calculateDistanceInKm(originCoordinate, report.coordinate);
              const isSelected = selectedReport?.id === report.id;
              const severityColor = getSeverityColor(report.severity);

              return (
                <TouchableOpacity
                  key={report.id}
                  style={[styles.reportItem, isSelected && styles.reportItemSelected]}
                  activeOpacity={0.8}
                  onPress={() => onSelectReport(report)}
                >
                  <View style={styles.reportItemTop}>
                    <View style={styles.severityRow}>
                      <View style={[styles.severityDot, { backgroundColor: severityColor }]} />
                      <Text style={[styles.severityLabel, { color: severityColor }]}>
                        {report.severity}
                      </Text>
                    </View>
                    <Text style={styles.distanceText}>{distanceKm.toFixed(2)} km</Text>
                  </View>

                  <Text style={styles.reportTitle} numberOfLines={1}>
                    {report.title}
                  </Text>
                  <Text style={styles.reportMeta} numberOfLines={1}>
                    {report.category} - {report.timestamp}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minWidth: 0,
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  mapFrameWrapper: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  panel: {
    position: 'absolute',
    top: 136,
    left: 16,
    width: 320,
    maxWidth: '90%',
    maxHeight: '46%',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#DCE5E1',
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E2925',
  },
  panelCount: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2F6F5E',
  },
  reportList: {
    flexGrow: 0,
  },
  reportListContent: {
    gap: 8,
  },
  reportItem: {
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
  },
  reportItemSelected: {
    backgroundColor: '#EFF4F2',
    borderColor: '#2F6F5E',
  },
  reportItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  severityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64746F',
  },
  reportTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E2925',
  },
  reportMeta: {
    fontSize: 11,
    color: '#64746F',
    marginTop: 2,
  },
});
