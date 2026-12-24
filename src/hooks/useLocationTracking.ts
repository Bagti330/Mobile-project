import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';

const DEFAULT_MALANG_LATITUDE = -7.9666;
const DEFAULT_MALANG_LONGITUDE = 112.6326;

export interface UseLocationTrackingResult {
  location: Location.LocationObject | null;
  errorMsg: string | null;
  requestLocation: () => Promise<boolean>;
  isLoading: boolean;
  isLoadingLocation: boolean;
}

const createFallbackLocation = (): Location.LocationObject => ({
  coords: {
    latitude: DEFAULT_MALANG_LATITUDE,
    longitude: DEFAULT_MALANG_LONGITUDE,
    altitude: null,
    accuracy: 100,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  },
  timestamp: Date.now(),
});

const extractLocationErrorMessage = (error: unknown, fallback: string): string => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'number'
  ) {
    const geoCode = (error as { code: number }).code;
    if (geoCode === 1) {
      return 'Izin akses lokasi ditolak.';
    }
    if (geoCode === 2) {
      return 'Layanan GPS atau lokasi tidak tersedia.';
    }
    if (geoCode === 3) {
      return 'Permintaan lokasi melebihi batas waktu.';
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
};

const toLocationObject = (position: GeolocationPosition): Location.LocationObject => ({
  coords: {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    altitude: position.coords.altitude,
    accuracy: position.coords.accuracy,
    altitudeAccuracy: position.coords.altitudeAccuracy,
    heading: position.coords.heading,
    speed: position.coords.speed,
  },
  timestamp: position.timestamp,
});

export const useLocationTracking = (): UseLocationTrackingResult => {
  const [location, setLocation] = useState<Location.LocationObject | null>(
    createFallbackLocation()
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const isMountedRef = useRef<boolean>(true);
  const nativeSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const webWatchIdRef = useRef<number | null>(null);

  const clearActiveWatcher = useCallback(() => {
    if (nativeSubscriptionRef.current) {
      try {
        nativeSubscriptionRef.current.remove();
      } catch (error: unknown) {
        console.error(
          'Gagal membersihkan watcher lokasi native:',
          extractLocationErrorMessage(error, 'Cleanup lokasi native gagal.')
        );
      } finally {
        nativeSubscriptionRef.current = null;
      }
    }

    if (webWatchIdRef.current !== null) {
      try {
        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
          navigator.geolocation.clearWatch(webWatchIdRef.current);
        }
      } catch (error: unknown) {
        console.error(
          'Gagal membersihkan watcher lokasi web:',
          extractLocationErrorMessage(error, 'Cleanup lokasi web gagal.')
        );
      } finally {
        webWatchIdRef.current = null;
      }
    }
  }, []);

  const startTracking = useCallback(
    async (isCancelled?: () => boolean): Promise<boolean> => {
      const shouldAbort = (): boolean =>
        !isMountedRef.current || (isCancelled ? isCancelled() : false);

      clearActiveWatcher();

      if (!shouldAbort()) {
        setIsLoading(true);
        setErrorMsg(null);
      }

      try {
        if (Platform.OS === 'web') {
          if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
            if (!shouldAbort()) {
              setLocation(createFallbackLocation());
              setErrorMsg('Browser tidak mendukung layanan geolokasi.');
            }
            return false;
          }

          const position = await new Promise<GeolocationPosition>(
            (resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000,
              });
            }
          );

          if (shouldAbort()) {
            return false;
          }

          setLocation(toLocationObject(position));
          setErrorMsg(null);

          const watchId = navigator.geolocation.watchPosition(
            (nextPosition) => {
              if (shouldAbort()) {
                return;
              }
              setLocation(toLocationObject(nextPosition));
              setErrorMsg(null);
            },
            (watchError: unknown) => {
              if (shouldAbort()) {
                return;
              }
              const message = extractLocationErrorMessage(
                watchError,
                'Gagal memantau lokasi browser.'
              );
              console.error('Kesalahan watchPosition web:', message);
              setErrorMsg(message);
            },
            {
              enableHighAccuracy: false,
              timeout: 15000,
              maximumAge: 30000,
            }
          );

          if (shouldAbort()) {
            navigator.geolocation.clearWatch(watchId);
            return false;
          }

          webWatchIdRef.current = watchId;
          return true;
        }

        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (shouldAbort()) {
          return false;
        }

        if (!servicesEnabled) {
          setErrorMsg('Layanan GPS perangkat tidak aktif. Aktifkan lokasi terlebih dahulu.');
          return false;
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (shouldAbort()) {
          return false;
        }

        if (status !== 'granted') {
          setErrorMsg('Izin akses lokasi ditolak.');
          return false;
        }

        const currentLocation = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (shouldAbort()) {
          return false;
        }

        setLocation(currentLocation);
        setErrorMsg(null);

        const subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 10,
          },
          (newLocation) => {
            if (shouldAbort()) {
              return;
            }
            setLocation(newLocation);
          }
        );

        if (shouldAbort()) {
          subscription.remove();
          return false;
        }

        nativeSubscriptionRef.current = subscription;
        return true;
      } catch (error: unknown) {
        const message = extractLocationErrorMessage(
          error,
          'Gagal mengakses lokasi perangkat.'
        );
        console.error('Kesalahan pelacakan lokasi:', message);
        if (!shouldAbort()) {
          setErrorMsg(message);
        }
        return false;
      } finally {
        if (!shouldAbort()) {
          setIsLoading(false);
        }
      }
    },
    [clearActiveWatcher]
  );

  const requestLocation = useCallback(async (): Promise<boolean> => {
    return startTracking();
  }, [startTracking]);

  useEffect(() => {
    isMountedRef.current = true;
    let isCancelled = false;

    void startTracking(() => isCancelled);

    return () => {
      isCancelled = true;
      isMountedRef.current = false;
      clearActiveWatcher();
    };
  }, [clearActiveWatcher, startTracking]);

  return {
    location,
    errorMsg,
    requestLocation,
    isLoading,
    isLoadingLocation: isLoading,
  };
};
