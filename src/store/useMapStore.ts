import { create } from 'zustand';
import type { Coordinate } from '../utils/haversine';

export type { Coordinate } from '../utils/haversine';

export interface MarkerData {
  id: string;
  coordinate: Coordinate;
  timestamp: number;
}

export interface MapState {
  currentLocation: Coordinate | null;
  markers: MarkerData[];
  lastError: string | null;
  setCurrentLocation: (location: Coordinate | null) => void;
  addMarker: (marker: MarkerData) => void;
  clearMarkers: () => void;
  clearError: () => void;
}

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

export const useMapStore = create<MapState>((set) => ({
  currentLocation: null,
  markers: [],
  lastError: null,

  clearError: () => {
    set({ lastError: null });
  },

  setCurrentLocation: (location: Coordinate | null) => {
    try {
      if (location === null) {
        set({ currentLocation: null, lastError: null });
        return;
      }

      if (!isValidCoordinate(location)) {
        throw new Error('Koordinat lokasi pengguna tidak valid.');
      }

      set({
        currentLocation: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        lastError: null,
      });
    } catch (error: unknown) {
      const message = extractMapErrorMessage(
        error,
        'Gagal memperbarui lokasi peta.'
      );
      console.error('Gagal memperbarui lokasi di map store:', message);
      set({ lastError: message });
    }
  },

  addMarker: (marker: MarkerData) => {
    try {
      if (!marker.id.trim() || !isValidCoordinate(marker.coordinate)) {
        throw new Error('Data marker peta tidak valid.');
      }

      const clonedMarker: MarkerData = {
        id: marker.id,
        timestamp: marker.timestamp,
        coordinate: {
          latitude: marker.coordinate.latitude,
          longitude: marker.coordinate.longitude,
        },
      };

      set((state) => ({
        markers: [
          clonedMarker,
          ...state.markers.filter((existingMarker) => existingMarker.id !== clonedMarker.id),
        ],
        lastError: null,
      }));
    } catch (error: unknown) {
      const message = extractMapErrorMessage(
        error,
        'Gagal menambahkan marker ke peta.'
      );
      console.error('Gagal menambah marker di map store:', message);
      set({ lastError: message });
    }
  },

  clearMarkers: () => {
    set({ markers: [], lastError: null });
  },
}));
