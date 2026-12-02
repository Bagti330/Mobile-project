import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import {
  useNetworkStore,
  type OfflineReportSyncHandler,
} from '../store/useNetworkStore';

const resolveNetInfoOnline = (state: NetInfoState): boolean => {
  return state.isConnected !== false && state.isInternetReachable !== false;
};

export const useNetworkSync = (syncHandler?: OfflineReportSyncHandler) => {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isSyncing = useNetworkStore((state) => state.isSyncing);
  const pendingQueue = useNetworkStore((state) => state.pendingQueue);
  const lastSyncError = useNetworkStore((state) => state.lastSyncError);
  const lastSyncedAt = useNetworkStore((state) => state.lastSyncedAt);
  const setOnlineStatus = useNetworkStore((state) => state.setOnlineStatus);
  const hydrateQueue = useNetworkStore((state) => state.hydrateQueue);
  const flushQueue = useNetworkStore((state) => state.flushQueue);

  const wasOfflineRef = useRef<boolean>(false);
  const syncHandlerRef = useRef<OfflineReportSyncHandler | undefined>(syncHandler);

  useEffect(() => {
    syncHandlerRef.current = syncHandler;
  }, [syncHandler]);

  useEffect(() => {
    let isMounted = true;

    const handleConnectivityChange = (nextOnline: boolean) => {
      if (!isMounted) {
        return;
      }

      setOnlineStatus(nextOnline);

      const hasPendingItems = useNetworkStore.getState().pendingQueue.length > 0;
      if (wasOfflineRef.current && nextOnline && hasPendingItems) {
        void flushQueue(syncHandlerRef.current);
      }

      wasOfflineRef.current = !nextOnline;
    };

    void hydrateQueue();

    if (Platform.OS === 'web') {
      const initialOnline =
        typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
          ? navigator.onLine
          : true;

      wasOfflineRef.current = !initialOnline;
      setOnlineStatus(initialOnline);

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

    void NetInfo.fetch().then((initialState) => {
      if (!isMounted) {
        return;
      }
      const initialOnline = resolveNetInfoOnline(initialState);
      wasOfflineRef.current = !initialOnline;
      setOnlineStatus(initialOnline);
    });

    const unsubscribe = NetInfo.addEventListener((state) => {
      handleConnectivityChange(resolveNetInfoOnline(state));
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [flushQueue, hydrateQueue, setOnlineStatus]);

  return {
    isOnline,
    isSyncing,
    pendingCount: pendingQueue.length,
    lastSyncError,
    lastSyncedAt,
  };
};
