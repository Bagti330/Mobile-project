import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  OFFLINE_QUEUE_STORAGE_KEY,
  clearOfflineQueue,
  loadOfflineQueue,
  loadOfflineQueueResult,
  saveOfflineQueue,
  saveOfflineQueueResult,
  type OfflineReportQueueItem,
} from '@/services/offlineQueueStorage';

const createQueueItem = (id: string): OfflineReportQueueItem => ({
  id,
  createdAt: '2026-12-24T04:00:00.000Z',
  retryCount: 0,
  payload: {
    id,
    title: `Laporan ${id}`,
    category: 'Infrastruktur Rusak',
    severity: 'Tinggi',
    description: 'Jalan berlubang di depan persimpangan utama.',
    timestamp: 'Baru saja',
    reporterNik: '3573011234567890',
    coordinate: {
      latitude: -7.9666,
      longitude: 112.6326,
    },
  },
});

describe('offlineQueueStorage', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('saves and loads valid offline report queue items', async () => {
    const items = [createQueueItem('rep-1'), createQueueItem('rep-2')];

    await saveOfflineQueue(items);
    const loaded = await loadOfflineQueue();

    expect(loaded).toEqual(items);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      OFFLINE_QUEUE_STORAGE_KEY,
      JSON.stringify(items)
    );
  });

  it('clears stored offline queue items', async () => {
    await saveOfflineQueue([createQueueItem('rep-clear')]);

    await clearOfflineQueue();
    const loaded = await loadOfflineQueue();

    expect(loaded).toEqual([]);
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(OFFLINE_QUEUE_STORAGE_KEY);
  });

  it('self-heals when stored JSON is corrupted', async () => {
    await AsyncStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, '{corrupted-json');

    const result = await loadOfflineQueueResult();

    expect(result.items).toEqual([]);
    expect(result.error).not.toBeNull();
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(OFFLINE_QUEUE_STORAGE_KEY);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('self-heals when stored JSON root value is not an array', async () => {
    await AsyncStorage.setItem(
      OFFLINE_QUEUE_STORAGE_KEY,
      JSON.stringify({ invalid: true })
    );

    const result = await loadOfflineQueueResult();

    expect(result.items).toEqual([]);
    expect(result.error).toBe('Format antrean offline tidak valid dan telah direset.');
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith(OFFLINE_QUEUE_STORAGE_KEY);
  });

  it('filters out malformed entries and persists sanitized valid queue items', async () => {
    const validItem = createQueueItem('rep-valid');
    const mixedPayload = [
      validItem,
      { id: '', retryCount: -1, createdAt: 'invalid', payload: null },
    ];
    await AsyncStorage.setItem(
      OFFLINE_QUEUE_STORAGE_KEY,
      JSON.stringify(mixedPayload)
    );

    const result = await loadOfflineQueueResult();

    expect(result.items).toEqual([validItem]);
    expect(result.error).toBe(
      'Sebagian data antrean offline tidak valid dan telah dibersihkan.'
    );
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(
      OFFLINE_QUEUE_STORAGE_KEY,
      JSON.stringify([validItem])
    );
  });

  it('returns explicit error when AsyncStorage write fails', async () => {
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('Disk penyimpanan penuh'));

    const writeResult = await saveOfflineQueueResult([createQueueItem('rep-fail')]);

    expect(writeResult.ok).toBe(false);
    expect(writeResult.error).toBe('Disk penyimpanan penuh');
  });
});
