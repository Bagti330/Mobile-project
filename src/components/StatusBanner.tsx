import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Linking } from 'react-native';
import { useNetworkStore } from '../store/useNetworkStore';

interface StatusBannerProps {
  permissionError: string | null;
}

export const StatusBanner = ({ permissionError }: StatusBannerProps) => {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isSyncing = useNetworkStore((state) => state.isSyncing);
  const pendingCount = useNetworkStore((state) => state.pendingQueue.length);
  const lastSyncError = useNetworkStore((state) => state.lastSyncError);

  const isOffline = !isOnline;
  const showPendingOnlineBanner = isOnline && !isSyncing && pendingCount > 0;

  if (
    !isOffline &&
    !isSyncing &&
    !showPendingOnlineBanner &&
    !permissionError &&
    !lastSyncError
  ) {
    return null;
  }

  return (
    <View style={styles.container}>
      {isOffline && (
        <View style={[styles.banner, styles.offlineBanner]}>
          <Text style={styles.bannerText}>
            {pendingCount > 0
              ? `Mode Offline: ${pendingCount} laporan tersimpan di perangkat dan menunggu sinkronisasi.`
              : 'Mode Offline: Data laporan akan disimpan sementara di perangkat.'}
          </Text>
        </View>
      )}

      {isSyncing && (
        <View style={[styles.banner, styles.syncBanner]}>
          <Text style={styles.bannerText}>
            Menyinkronkan {pendingCount} laporan tertunda ke server...
          </Text>
        </View>
      )}

      {showPendingOnlineBanner && (
        <View style={[styles.banner, styles.syncBanner]}>
          <Text style={styles.bannerText}>
            {pendingCount} laporan menunggu sinkronisasi.
          </Text>
        </View>
      )}

      {lastSyncError && (
        <View style={[styles.banner, styles.permissionBanner]}>
          <Text style={styles.bannerText}>{lastSyncError}</Text>
        </View>
      )}

      {permissionError && (
        <View style={[styles.banner, styles.permissionBanner]}>
          <Text style={styles.bannerText}>{permissionError}</Text>
          <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.settingsBtn}>
            <Text style={styles.settingsText}>Buka Pengaturan</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    gap: 6,
  },
  banner: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  syncBanner: {
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#0284c7',
  },
  permissionBanner: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  bannerText: {
    fontSize: 12,
    color: '#1e293b',
    fontWeight: '600',
    flex: 1,
  },
  settingsBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  settingsText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
});
