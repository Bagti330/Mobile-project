import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import {
  useNetworkStore,
  type OfflineReportSyncHandler,
} from '../store/useNetworkStore';

export interface UseNetworkSyncResult {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastError: string | null;
  lastSyncError: string | null;
  lastSyncedAt: string | null;
}

const extractSyncErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
};

const resolveNetInfoOnline = (state: NetInfoState): boolean => {
  return state.isConnected !== false && state.isInternetReachable !== false;
};

export const useNetworkSync = (
  syncHandler: OfflineReportSyncHandler
): UseNetworkSyncResult => {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isSyncing = useNetworkStore((state) => state.isSyncing);
  const pendingQueue = useNetworkStore((state) => state.pendingQueue);
  const lastError = useNetworkStore((state) => state.lastError);
  const lastSyncError = useNetworkStore((state) => state.lastSyncError);
  const lastSyncedAt = useNetworkStore((state) => state.lastSyncedAt);
  const setOnlineStatus = useNetworkStore((state) => state.setOnlineStatus);
  const hydrateQueue = useNetworkStore((state) => state.hydrateQueue);
  const flushQueue = useNetworkStore((state) => state.flushQueue);

  const syncHandlerRef = useRef<OfflineReportSyncHandler>(syncHandler);

  useEffect(() => {
    syncHandlerRef.current = syncHandler;
  }, [syncHandler]);

  useEffect(() => {
    let isMounted = true;
    let isQueueHydrated = false;
    let isConnectivityInitialized = false;

    const runAutoSync = async () => {
      if (!isMounted) {
        return;
      }

      try {
        await flushQueue(syncHandlerRef.current);
      } catch (error: unknown) {
        if (!isMounted) {
          return;
        }
        console.error(
          'Gagal menjalankan sinkronisasi otomatis antrean offline:',
          extractSyncErrorMessage(error, 'Terjadi gangguan sinkronisasi jaringan.')
        );
      }
    };

    const handleConnectivityChange = (nextOnline: boolean) => {
      if (!isMounted) {
        return;
      }

      isConnectivityInitialized = true;
      setOnlineStatus(nextOnline);

      const hasPendingItems = useNetworkStore.getState().pendingQueue.length > 0;
      if (isQueueHydrated && nextOnline && hasPendingItems) {
        void runAutoSync();
      }
    };

    const initializeQueue = async () => {
      try {
        await hydrateQueue();
        if (!isMounted) {
          return;
        }
        isQueueHydrated = true;
        const state = useNetworkStore.getState();
        if (
          isConnectivityInitialized &&
          state.isOnline &&
          state.pendingQueue.length > 0
        ) {
          await runAutoSync();
        }
      } catch (error: unknown) {
        if (!isMounted) {
          return;
        }
        console.error(
          'Gagal memuat antrean laporan offline:',
          extractSyncErrorMessage(error, 'Gagal mengakses antrean lokal.')
        );
      }
    };

    void initializeQueue();

    if (Platform.OS === 'web') {
      const initialOnline =
        typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
          ? navigator.onLine
          : true;

      handleConnectivityChange(initialOnline);

      const handleOnline = () => handleConnectivityChange(true);
      const handleOffline = () => handleConnectivityChange(false);

      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
      }

      return () => {
        isMounted = false;
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', handleOnline);
          window.removeEventListener('offline', handleOffline);
        }
      };
    }

    const fetchInitialNativeNetwork = async () => {
      try {
        const initialState = await NetInfo.fetch();
        if (!isMounted) {
          return;
        }
        handleConnectivityChange(resolveNetInfoOnline(initialState));
      } catch (error: unknown) {
        if (!isMounted) {
          return;
        }
        console.error(
          'Gagal memeriksa koneksi internet perangkat:',
          extractSyncErrorMessage(error, 'Status jaringan tidak dapat dibaca.')
        );
      }
    };

    void fetchInitialNativeNetwork();

    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = NetInfo.addEventListener((state) => {
        handleConnectivityChange(resolveNetInfoOnline(state));
      });
    } catch (error: unknown) {
      console.error(
        'Gagal mendaftarkan listener jaringan:',
        extractSyncErrorMessage(error, 'Pemantau jaringan tidak tersedia.')
      );
    }

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [flushQueue, hydrateQueue, setOnlineStatus]);

  return {
    isOnline,
    isSyncing,
    pendingCount: pendingQueue.length,
    lastError,
    lastSyncError,
    lastSyncedAt,
  };
};
