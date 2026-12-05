import { create } from 'zustand';
import type { Coordinate } from '../utils/haversine';

export type { Coordinate } from '../utils/haversine';

export interface MarkerData {
  id: string;
  coordinate: Coordinate;
  timestamp: number;
}

interface MapState {
  currentLocation: Coordinate | null;
  markers: MarkerData[];
  setCurrentLocation: (location: Coordinate | null) => void;
  addMarker: (marker: MarkerData) => void;
}

export const useMapStore = create<MapState>((set) => ({
  currentLocation: null,
  markers: [],
  setCurrentLocation: (currentLocation) => set({ currentLocation }),
  addMarker: (marker) =>
    set((state) => ({
      markers: [
        marker,
        ...state.markers.filter((existingMarker) => existingMarker.id !== marker.id),
      ],
    })),
}));
