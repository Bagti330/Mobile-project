import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReportItem } from '@/types/report';
import { useNetworkStore } from '@/store/useNetworkStore';

const createReport = (id: string, title = `Laporan ${id}`): ReportItem => ({
  id,
  title,
  category: 'Bencana Alam',
  severity: 'Tinggi',
  description: 'Genangan air di jalan protokol.',
  timestamp: 'Baru saja',
  reporterNik: '3573011234567890',
  coordinate: {
    latitude: -7.9666,
    longitude: 112.6326,
  },
});

const resetNetworkStore = () => {
  useNetworkStore.setState({
    isOnline: true,
    isSyncing: false,
    isHydrating: false,
    pendingQueue: [],
    lastError: null,
    lastSyncError: null,
    lastSyncedAt: null,
  });
};

describe('useNetworkStore', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    resetNetworkStore();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('enqueues offline reports immutably and deduplicates by id', async () => {
    const first = createReport('r-1', 'Versi Awal');
    const updated = createReport('r-1', 'Versi Terbaru');
    const second = createReport('r-2', 'Laporan Kedua');

    await useNetworkStore.getState().enqueueOfflineReport(first);
    await useNetworkStore.getState().enqueueOfflineReport(updated);
    await useNetworkStore.getState().enqueueOfflineReport(second);

    const state = useNetworkStore.getState();
    expect(state.pendingQueue).toHaveLength(2);
    expect(state.pendingQueue[0].payload.title).toBe('Versi Terbaru');
    expect(state.pendingQueue[1].id).toBe('r-2');
    expect(state.lastError).toBeNull();
  });

  it('removes a queued report by id and updates persisted queue', async () => {
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-1'));
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-2'));

    await useNetworkStore.getState().removeQueuedReport('r-1');

    const state = useNetworkStore.getState();
    expect(state.pendingQueue).toHaveLength(1);
    expect(state.pendingQueue[0].id).toBe('r-2');
  });

  it('flushes entire queue on full sync success and resets isSyncing', async () => {
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-1'));
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-2'));

    const syncHandler = jest.fn(async () => {});
    await useNetworkStore.getState().flushQueue(syncHandler);

    const state = useNetworkStore.getState();
    expect(syncHandler).toHaveBeenCalledTimes(2);
    expect(state.pendingQueue).toHaveLength(0);
    expect(state.isSyncing).toBe(false);
    expect(state.lastSyncError).toBeNull();
    expect(state.lastError).toBeNull();
    expect(state.lastSyncedAt).not.toBeNull();
  });

  it('retains failed items with incremented retryCount on partial sync failure', async () => {
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-ok'));
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-fail'));

    const syncHandler = jest.fn(async (item: { id: string }) => {
      if (item.id === 'r-fail') {
        throw new Error('Server timeout 504');
      }
    });

    await useNetworkStore.getState().flushQueue(syncHandler);

    const state = useNetworkStore.getState();
    expect(state.pendingQueue).toHaveLength(1);
    expect(state.pendingQueue[0].id).toBe('r-fail');
    expect(state.pendingQueue[0].retryCount).toBe(1);
    expect(state.isSyncing).toBe(false);
    expect(state.lastSyncError).toBe('Server timeout 504');
    expect(state.lastError).toBe('Server timeout 504');
    expect(state.lastSyncedAt).not.toBeNull();
  });

  it('always resets isSyncing in finally block even if persistence fails', async () => {
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-1'));
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('Penyimpanan lokal gagal'));

    const syncHandler = jest.fn(async () => {});
    await useNetworkStore.getState().flushQueue(syncHandler);

    const state = useNetworkStore.getState();
    expect(state.isSyncing).toBe(false);
    expect(state.lastError).toBe('Penyimpanan lokal gagal');
  });

  it('does not flush queue while offline and hydrates persisted queue cleanly', async () => {
    await useNetworkStore.getState().enqueueOfflineReport(createReport('r-offline'));
    useNetworkStore.setState({ pendingQueue: [], isOnline: false });

    await useNetworkStore.getState().hydrateQueue();
    expect(useNetworkStore.getState().pendingQueue).toHaveLength(1);
    expect(useNetworkStore.getState().isHydrating).toBe(false);

    const syncHandler = jest.fn(async () => {});
    await useNetworkStore.getState().flushQueue(syncHandler);
    expect(syncHandler).not.toHaveBeenCalled();
  });
});
