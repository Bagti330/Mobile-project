import { create } from 'zustand';
import type { ReportItem } from '../types/report';
import {
  loadOfflineQueueResult,
  saveOfflineQueueResult,
  type OfflineReportQueueItem,
} from '../services/offlineQueueStorage';

export type OfflineReportSyncHandler = (item: OfflineReportQueueItem) => Promise<void>;

export interface NetworkState {
  isOnline: boolean;
  isSyncing: boolean;
  isHydrating: boolean;
  pendingQueue: OfflineReportQueueItem[];
  lastError: string | null;
  lastSyncError: string | null;
  lastSyncedAt: string | null;
  setOnlineStatus: (isOnline: boolean) => void;
  hydrateQueue: () => Promise<void>;
  enqueueOfflineReport: (payload: ReportItem) => Promise<void>;
  removeQueuedReport: (id: string) => Promise<void>;
  flushQueue: (syncHandler: OfflineReportSyncHandler) => Promise<void>;
  clearError: () => void;
}

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const cloneReportItem = (item: ReportItem): ReportItem => ({
  ...item,
  coordinate: {
    latitude: item.coordinate.latitude,
    longitude: item.coordinate.longitude,
  },
});

export const useNetworkStore = create<NetworkState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  isHydrating: false,
  pendingQueue: [],
  lastError: null,
  lastSyncError: null,
  lastSyncedAt: null,

  setOnlineStatus: (isOnline: boolean) => {
    set({ isOnline });
  },

  clearError: () => {
    set({ lastError: null, lastSyncError: null });
  },

  hydrateQueue: async () => {
    set({ isHydrating: true, lastError: null });

    try {
      const { items, error } = await loadOfflineQueueResult();
      set({
        pendingQueue: items.map((item) => ({
          ...item,
          payload: cloneReportItem(item.payload),
        })),
        lastError: error,
      });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Gagal memuat antrean laporan offline.'
      );
      console.error('Gagal melakukan hidrasi antrean offline:', message);
      set({
        pendingQueue: [],
        lastError: message,
      });
    } finally {
      set({ isHydrating: false });
    }
  },

  enqueueOfflineReport: async (payload: ReportItem) => {
    try {
      const clonedPayload = cloneReportItem(payload);
      const newItem: OfflineReportQueueItem = {
        id: clonedPayload.id,
        payload: clonedPayload,
        createdAt: new Date().toISOString(),
        retryCount: 0,
      };

      const existingWithoutDuplicate = get().pendingQueue.filter(
        (item) => item.id !== newItem.id
      );
      const updatedQueue = [...existingWithoutDuplicate, newItem];

      const writeResult = await saveOfflineQueueResult(updatedQueue);
      set({
        pendingQueue: updatedQueue,
        lastError: writeResult.error,
      });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Gagal menambahkan laporan ke antrean offline.'
      );
      console.error('Gagal enqueue laporan offline:', message);
      set({ lastError: message });
    }
  },

  removeQueuedReport: async (id: string) => {
    try {
      const updatedQueue = get().pendingQueue.filter((item) => item.id !== id);
      const writeResult = await saveOfflineQueueResult(updatedQueue);
      set({
        pendingQueue: updatedQueue,
        lastError: writeResult.error,
      });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Gagal menghapus laporan dari antrean offline.'
      );
      console.error('Gagal menghapus item antrean offline:', message);
      set({ lastError: message });
    }
  },

  flushQueue: async (syncHandler: OfflineReportSyncHandler) => {
    const { isSyncing, isOnline, pendingQueue, lastSyncedAt } = get();

    if (isSyncing || !isOnline || pendingQueue.length === 0) {
      return;
    }

    const batchSnapshot = pendingQueue.map((item) => ({
      ...item,
      payload: cloneReportItem(item.payload),
    }));
    const processedIds = new Set(batchSnapshot.map((item) => item.id));

    set({ isSyncing: true, lastError: null, lastSyncError: null });

    try {
      const failedItems: OfflineReportQueueItem[] = [];
      let syncedCount = 0;
      let syncError: string | null = null;

      for (const item of batchSnapshot) {
        try {
          await syncHandler(item);
          syncedCount += 1;
        } catch (error: unknown) {
          syncError = getErrorMessage(
            error,
            'Gagal menyinkronkan laporan tertunda.'
          );
          console.error(`Gagal menyinkronkan laporan (${item.id}):`, syncError);
          failedItems.push({
            ...item,
            retryCount: item.retryCount + 1,
          });
        }
      }

      const newlyEnqueuedItems = get().pendingQueue.filter(
        (item) => !processedIds.has(item.id)
      );
      const nextQueue = [...failedItems, ...newlyEnqueuedItems];

      const writeResult = await saveOfflineQueueResult(nextQueue);
      const combinedError = syncError ?? writeResult.error;

      set({
        pendingQueue: nextQueue,
        lastError: combinedError,
        lastSyncError: syncError,
        lastSyncedAt: syncedCount > 0 ? new Date().toISOString() : lastSyncedAt,
      });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Terjadi kesalahan saat menyinkronkan antrean laporan.'
      );
      console.error('Kesalahan tak terduga saat flushQueue:', message);
      set({
        lastError: message,
        lastSyncError: message,
      });
    } finally {
      set({ isSyncing: false });
    }
  },
}));
