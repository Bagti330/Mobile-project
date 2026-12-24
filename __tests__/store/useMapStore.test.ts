import { useMapStore, type Coordinate, type MarkerData } from '@/store/useMapStore';

describe('useMapStore', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    useMapStore.setState({
      currentLocation: null,
      markers: [],
      lastError: null,
    });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('sets valid finite location immutably and allows clearing to null', () => {
    const coord: Coordinate = { latitude: -7.9666, longitude: 112.6326 };

    useMapStore.getState().setCurrentLocation(coord);
    coord.latitude = 99;

    const state = useMapStore.getState();
    expect(state.currentLocation).toEqual({
      latitude: -7.9666,
      longitude: 112.6326,
    });
    expect(state.lastError).toBeNull();

    useMapStore.getState().setCurrentLocation(null);
    expect(useMapStore.getState().currentLocation).toBeNull();
  });

  it('rejects non-finite or out-of-range coordinates and sets lastError', () => {
    useMapStore.getState().setCurrentLocation({
      latitude: 120,
      longitude: 112.6326,
    });

    expect(useMapStore.getState().currentLocation).toBeNull();
    expect(useMapStore.getState().lastError).toBe(
      'Koordinat lokasi pengguna tidak valid.'
    );

    useMapStore.getState().setCurrentLocation({
      latitude: Number.NaN,
      longitude: 112.6326,
    });

    expect(useMapStore.getState().lastError).toBe(
      'Koordinat lokasi pengguna tidak valid.'
    );
  });

  it('adds markers immutably, deduplicates by id, and validates coordinates', () => {
    const marker: MarkerData = {
      id: 'm-1',
      coordinate: { latitude: -7.965, longitude: 112.631 },
      timestamp: 1700000000000,
    };

    const previousMarkers = useMapStore.getState().markers;
    useMapStore.getState().addMarker(marker);
    marker.coordinate.longitude = 0;

    const afterFirst = useMapStore.getState();
    expect(afterFirst.markers).not.toBe(previousMarkers);
    expect(afterFirst.markers).toHaveLength(1);
    expect(afterFirst.markers[0].coordinate.longitude).toBe(112.631);

    useMapStore.getState().addMarker({
      id: 'm-1',
      coordinate: { latitude: -7.97, longitude: 112.64 },
      timestamp: 1700000001000,
    });
    expect(useMapStore.getState().markers).toHaveLength(1);
    expect(useMapStore.getState().markers[0].coordinate.latitude).toBe(-7.97);

    useMapStore.getState().addMarker({
      id: 'm-bad',
      coordinate: { latitude: -7.97, longitude: Number.POSITIVE_INFINITY },
      timestamp: 1700000002000,
    });
    expect(useMapStore.getState().markers).toHaveLength(1);
    expect(useMapStore.getState().lastError).toBe('Data marker peta tidak valid.');

    useMapStore.getState().clearMarkers();
    expect(useMapStore.getState().markers).toEqual([]);
    expect(useMapStore.getState().lastError).toBeNull();
  });
});
