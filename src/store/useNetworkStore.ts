import { create } from 'zustand';
import type { ReportItem } from '../types/report';
import {
  loadOfflineQueue,
  saveOfflineQueue,
  type OfflineReportQueueItem,
} from '../services/offlineQueueStorage';

export type OfflineReportSyncHandler = (item: OfflineReportQueueItem) => Promise<void>;

export interface NetworkState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingQueue: OfflineReportQueueItem[];
  lastSyncError: string | null;
  lastSyncedAt: string | null;
  setOnlineStatus: (isOnline: boolean) => void;
  hydrateQueue: () => Promise<void>;
  enqueueOfflineReport: (payload: ReportItem) => Promise<void>;
  removeQueuedReport: (id: string) => Promise<void>;
  flushQueue: (syncHandler?: OfflineReportSyncHandler) => Promise<void>;
}

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Gagal menyinkronkan laporan tertunda.';
};

export const useNetworkStore = create<NetworkState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  pendingQueue: [],
  lastSyncError: null,
  lastSyncedAt: null,

  setOnlineStatus: (isOnline: boolean) => {
    set({ isOnline });
  },

  hydrateQueue: async () => {
    const storedQueue = await loadOfflineQueue();
    set({ pendingQueue: storedQueue });
  },

  enqueueOfflineReport: async (payload: ReportItem) => {
    const newItem: OfflineReportQueueItem = {
      id: payload.id,
      payload,
      createdAt: new Date().toISOString(),
      retryCount: 0,
    };

    const updatedQueue = [...get().pendingQueue, newItem];
    await saveOfflineQueue(updatedQueue);
    set({ pendingQueue: updatedQueue });
  },

  removeQueuedReport: async (id: string) => {
    const updatedQueue = get().pendingQueue.filter((item) => item.id !== id);
    await saveOfflineQueue(updatedQueue);
    set({ pendingQueue: updatedQueue });
  },

  flushQueue: async (syncHandler?: OfflineReportSyncHandler) => {
    const { isSyncing, isOnline, pendingQueue, lastSyncedAt } = get();

    if (isSyncing || !isOnline || pendingQueue.length === 0) {
      return;
    }

    set({ isSyncing: true, lastSyncError: null });

    const remainingQueue: OfflineReportQueueItem[] = [];
    let syncedCount = 0;
    let syncError: string | null = null;

    for (const item of pendingQueue) {
      try {
        if (syncHandler) {
          await syncHandler(item);
        }
        syncedCount += 1;
      } catch (error) {
        syncError = getErrorMessage(error);
        remainingQueue.push({
          ...item,
          retryCount: item.retryCount + 1,
        });
      }
    }

    await saveOfflineQueue(remainingQueue);

    set({
      pendingQueue: remainingQueue,
      isSyncing: false,
      lastSyncError: syncError,
      lastSyncedAt: syncedCount > 0 ? new Date().toISOString() : lastSyncedAt,
    });
  },
}));
