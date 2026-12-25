import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, {
  Marker,
  Circle,
  Callout,
  Region,
  MapPressEvent,
  type MapType,
} from 'react-native-maps';
import { useMapStore, type Coordinate, type MarkerData } from '@/store/useMapStore';
import { calculateDistanceInKm } from '@/utils/haversine';
import { CustomMarker } from '@/components/CustomMarker';
import type { ReportItem } from '@/types/report';

export type NativeMapLayerType = 'hybrid' | 'standard';

export interface InteractiveMapProps {
  onMarkerPress?: (marker: MarkerData) => void;
  enableAddMarkerOnPress?: boolean;
  reports?: ReportItem[];
  onSelectReport?: (report: ReportItem) => void;
  onMapBackgroundPress?: () => void;
  mapType?: NativeMapLayerType;
  onMapTypeChange?: (nextType: NativeMapLayerType) => void;
}

const DEFAULT_REGION: Region = {
  latitude: -7.96662,
  longitude: 112.63263,
  latitudeDelta: 0.015,
  longitudeDelta: 0.015,
};

const CONTROL_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

const extractMapErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const isValidCoordinate = (coordinate: Coordinate): boolean => {
  return (
    Number.isFinite(coordinate.latitude) &&
    Number.isFinite(coordinate.longitude) &&
    coordinate.latitude >= -90 &&
    coordinate.latitude <= 90 &&
    coordinate.longitude >= -180 &&
    coordinate.longitude <= 180
  );
};

const isValidRegion = (region: Region): boolean => {
  return (
    isValidCoordinate(region) &&
    Number.isFinite(region.latitudeDelta) &&
    Number.isFinite(region.longitudeDelta) &&
    region.latitudeDelta > 0 &&
    region.longitudeDelta > 0
  );
};

export function InteractiveMap({
  onMarkerPress,
  enableAddMarkerOnPress = true,
  reports = [],
  onSelectReport,
  onMapBackgroundPress,
  mapType,
  onMapTypeChange,
}: InteractiveMapProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;

  const [internalMapType, setInternalMapType] = useState<NativeMapLayerType>('hybrid');
  const activeMapType = mapType ?? internalMapType;

  const resolvedMapType = useMemo<MapType>(() => {
    if (activeMapType === 'hybrid') {
      return Platform.OS === 'ios' ? 'hybridFlyover' : 'hybrid';
    }
    return 'standard';
  }, [activeMapType]);

  const handleToggleMapType = useCallback(() => {
    const nextType: NativeMapLayerType =
      activeMapType === 'hybrid' ? 'standard' : 'hybrid';
    if (mapType === undefined) {
      setInternalMapType(nextType);
    }
    onMapTypeChange?.(nextType);
  }, [activeMapType, mapType, onMapTypeChange]);

  const mapLayerA11yState = useMemo(
    () => ({ selected: activeMapType === 'hybrid' }),
    [activeMapType]
  );

  const mapRef = useRef<MapView | null>(null);
  const isMapReadyRef = useRef<boolean>(false);
  const currentLocation = useMapStore((state) => state.currentLocation);
  const currentLatitude = currentLocation?.latitude;
  const currentLongitude = currentLocation?.longitude;
  const markers = useMapStore((state) => state.markers);
  const addMarker = useMapStore((state) => state.addMarker);

  const initialRegion = useMemo<Region>(
    () =>
      currentLocation && isValidCoordinate(currentLocation)
        ? {
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          }
        : DEFAULT_REGION,
    [currentLocation]
  );

  const regionRef = useRef<Region>(initialRegion);

  const safeAnimateToRegion = useCallback((region: Region, duration: number) => {
    const activeMap = mapRef.current;
    if (!activeMap || !isMapReadyRef.current || !isValidRegion(region)) {
      return;
    }

    try {
      regionRef.current = region;
      activeMap.animateToRegion(region, duration);
    } catch (error: unknown) {
      console.error(
        'Gagal menganimasikan kamera peta native:',
        extractMapErrorMessage(error, 'Animasi kamera peta gagal.')
      );
    }
  }, []);

  useEffect(() => {
    if (
      currentLatitude === undefined ||
      currentLongitude === undefined
    ) {
      return;
    }

    const nextRegion: Region = {
      latitude: currentLatitude,
      longitude: currentLongitude,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };

    safeAnimateToRegion(nextRegion, 800);
  }, [currentLatitude, currentLongitude, safeAnimateToRegion]);

  const mapPadding = useMemo(
    () => ({
      top: insets.top + (isLandscape ? (isCompactLandscape ? 72 : 96) : 132),
      right: insets.right + (isLandscape ? 88 : 16),
      bottom: insets.bottom + (isLandscape ? 64 : 84),
      left: insets.left + 16,
    }),
    [
      insets.bottom,
      insets.left,
      insets.right,
      insets.top,
      isCompactLandscape,
      isLandscape,
    ]
  );

  const handleMapPress = useCallback(
    (e: MapPressEvent) => {
      onMapBackgroundPress?.();
      if (!enableAddMarkerOnPress) return;

      try {
        const coordinate: Coordinate = e.nativeEvent.coordinate;
        if (!isValidCoordinate(coordinate)) {
          return;
        }
        const newMarker: MarkerData = {
          id: `marker-${Date.now()}`,
          coordinate,
          timestamp: Date.now(),
        };
        addMarker(newMarker);
      } catch (error: unknown) {
        console.error(
          'Gagal memproses klik pada peta native:',
          extractMapErrorMessage(error, 'Koordinat klik peta tidak valid.')
        );
      }
    },
    [addMarker, enableAddMarkerOnPress, onMapBackgroundPress]
  );

  const handleZoom = useCallback(
    (factor: number) => {
      const current = regionRef.current;
      const nextLatDelta = Math.min(Math.max(current.latitudeDelta * factor, 0.002), 1.5);
      const nextLonDelta = Math.min(Math.max(current.longitudeDelta * factor, 0.002), 1.5);
      const nextRegion: Region = {
        latitude: current.latitude,
        longitude: current.longitude,
        latitudeDelta: nextLatDelta,
        longitudeDelta: nextLonDelta,
      };

      safeAnimateToRegion(nextRegion, 260);
    },
    [safeAnimateToRegion]
  );

  const handleRecenter = useCallback(() => {
    const targetLat = currentLatitude ?? DEFAULT_REGION.latitude;
    const targetLon = currentLongitude ?? DEFAULT_REGION.longitude;
    const nextRegion: Region = {
      latitude: targetLat,
      longitude: targetLon,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };

    safeAnimateToRegion(nextRegion, 450);
  }, [currentLatitude, currentLongitude, safeAnimateToRegion]);

  const controlsBottomOffset = Math.max(
    insets.bottom + (isLandscape ? 14 : 24),
    isLandscape ? 18 : 30
  );
  const controlsLeftOffset = Math.max(insets.left + 12, 16);

  return (
    <View style={styles.container} accessible={false}>
      <MapView
        ref={mapRef}
        style={[styles.map, { width, height }]}
        mapType={resolvedMapType}
        initialRegion={initialRegion}
        mapPadding={mapPadding}
        showsBuildings={true}
        showsPointsOfInterests={true}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        onMapReady={() => {
          isMapReadyRef.current = true;
        }}
        onRegionChangeComplete={(region) => {
          if (isValidRegion(region)) {
            regionRef.current = region;
          }
        }}
        onPress={handleMapPress}
      >
        {currentLocation && isValidCoordinate(currentLocation) && (
          <Circle
            center={currentLocation}
            radius={25}
            strokeColor="rgba(4, 120, 87, 0.85)"
            fillColor="rgba(16, 185, 129, 0.2)"
          />
        )}

        {onSelectReport &&
          reports.map((report) => (
            <CustomMarker
              key={report.id}
              report={report}
              onSelect={onSelectReport}
            />
          ))}

        {markers.map((marker, index) => {
          const distanceKm = currentLocation
            ? calculateDistanceInKm(currentLocation, marker.coordinate)
            : null;

          return (
            <Marker
              key={marker.id}
              coordinate={marker.coordinate}
              pinColor="#E53935"
              onPress={() => onMarkerPress?.(marker)}
            >
              <Callout>
                <View style={styles.calloutContainer}>
                  <Text style={styles.calloutTitle}>Laporan #{index + 1}</Text>
                  <Text style={styles.calloutCoord}>
                    {marker.coordinate.latitude.toFixed(5)},{' '}
                    {marker.coordinate.longitude.toFixed(5)}
                  </Text>
                  {distanceKm !== null && (
                    <Text style={styles.calloutDistance}>
                      Jarak:{' '}
                      {distanceKm < 1
                        ? `${Math.round(distanceKm * 1000)} m`
                        : `${distanceKm.toFixed(2)} km`}
                    </Text>
                  )}
                  <Text style={styles.calloutTime}>
                    {new Date(marker.timestamp).toLocaleTimeString('id-ID')}
                  </Text>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      <View
        style={[
          styles.controlsContainer,
          isLandscape && styles.controlsLandscape,
          {
            bottom: controlsBottomOffset,
            left: controlsLeftOffset,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.controlButton,
            isCompactLandscape && styles.controlButtonCompact,
          ]}
          onPress={() => handleZoom(0.5)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Perbesar peta"
          hitSlop={CONTROL_HIT_SLOP}
        >
          <Text style={styles.controlButtonText}>+</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.controlButton,
            isCompactLandscape && styles.controlButtonCompact,
          ]}
          onPress={() => handleZoom(2)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Perkecil peta"
          hitSlop={CONTROL_HIT_SLOP}
        >
          <Text style={styles.controlButtonText}>-</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.layerToggleButton,
            isCompactLandscape && styles.recenterButtonCompact,
          ]}
          onPress={handleToggleMapType}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={
            activeMapType === 'hybrid'
              ? 'Mode peta Satelit aktif, ketuk untuk beralih ke Peta standar'
              : 'Mode peta standar aktif, ketuk untuk beralih ke Satelit'
          }
          accessibilityState={mapLayerA11yState}
          hitSlop={CONTROL_HIT_SLOP}
        >
          <View
            style={[
              styles.layerIndicatorDot,
              activeMapType === 'hybrid'
                ? styles.layerIndicatorSatellite
                : styles.layerIndicatorStandard,
            ]}
          />
          <Text style={styles.layerToggleButtonText}>
            {activeMapType === 'hybrid' ? 'Satelit' : 'Peta'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.recenterButton,
            isCompactLandscape && styles.recenterButtonCompact,
          ]}
          onPress={handleRecenter}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Pusatkan peta ke lokasi saat ini"
          hitSlop={CONTROL_HIT_SLOP}
        >
          <Text style={styles.recenterButtonText}>Lokasi</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
  },
  map: {
    flex: 1,
  },
  controlsContainer: {
    position: 'absolute',
    zIndex: 12,
    gap: 8,
    alignItems: 'flex-start',
  },
  controlsLandscape: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderWidth: 1.5,
    borderColor: '#047857',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  controlButtonCompact: {
    width: 36,
    height: 36,
  },
  controlButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#047857',
  },
  recenterButton: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderWidth: 1.5,
    borderColor: '#047857',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  layerToggleButton: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderWidth: 1.5,
    borderColor: '#047857',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    elevation: 4,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  layerIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  layerIndicatorSatellite: {
    backgroundColor: '#10B981',
  },
  layerIndicatorStandard: {
    backgroundColor: '#047857',
  },
  layerToggleButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  recenterButtonCompact: {
    height: 36,
    paddingHorizontal: 10,
  },
  recenterButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  calloutContainer: {
    padding: 8,
    minWidth: 140,
  },
  calloutTitle: {
    fontWeight: '700',
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 2,
  },
  calloutCoord: {
    fontSize: 12,
    color: '#475569',
  },
  calloutDistance: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
    marginTop: 2,
  },
  calloutTime: {
    fontSize: 10,
    color: '#9CA3AF',
    marginTop: 4,
  },
});
