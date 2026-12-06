import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { useNetworkStore } from '../store/useNetworkStore';

interface StatusBannerProps {
  permissionError: string | null;
}

export const StatusBanner = React.memo(({ permissionError }: StatusBannerProps) => {
  // Ambil state dari useNetworkStore milik Adam
  // (Sesuaikan nama properti jika di store Adam menggunakan nama berbeda, misal: queue / pendingReports)
  const isConnected = useNetworkStore((state: any) => state.isConnected ?? true);
  const isSyncing = useNetworkStore((state: any) => state.isSyncing ?? false);
  const queueCount = useNetworkStore(
    (state: any) => state.offlineQueue?.length ?? state.queue?.length ?? 0
  );

  const isOffline = isConnected === false;

  if (!isOffline && !isSyncing && queueCount === 0 && !permissionError) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* 1. Status Offline & Jumlah Antrean Tertunda */}
      {isOffline && (
        <View style={[styles.banner, styles.offlineBanner]}>
          <Text style={styles.bannerText}>
            📡 Mode Offline{queueCount > 0 ? ` • ${queueCount} laporan dalam antrean` : ''}
          </Text>
          {queueCount > 0 && (
            <View style={styles.queueBadge}>
              <Text style={styles.queueBadgeText}>{queueCount} Tertunda</Text>
            </View>
          )}
        </View>
      )}

      {/* 2. Status Sedang Menyinkronkan Antrean ke Server */}
      {!isOffline && (isSyncing || queueCount > 0) && (
        <View style={[styles.banner, styles.syncBanner]}>
          <ActivityIndicator size="small" color="#0369a1" style={{ marginRight: 8 }} />
          <Text style={styles.syncText}>
            Menyinkronkan {queueCount > 0 ? `${queueCount} laporan tertunda` : 'data'} ke server...
          </Text>
        </View>
      )}

      {/* 3. Status Izin GPS/Kamera Ditolak */}
      {permissionError && (
        <View style={[styles.banner, styles.permissionBanner]}>
          <Text style={styles.permissionText} numberOfLines={2}>
            ⚠️ {permissionError}
          </Text>
          <TouchableOpacity
            onPress={() => Linking.openSettings()}
            style={styles.settingsBtn}
          >
            <Text style={styles.settingsText}>Izin</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    gap: 6,
  },
  banner: {
    paddingVertical: 7,
    paddingHorizontal: 10,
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
    borderColor: '#38bdf8',
    justifyContent: 'flex-start',
  },
  permissionBanner: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  bannerText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '600',
    flex: 1,
  },
  syncText: {
    fontSize: 12,
    color: '#0369a1',
    fontWeight: '600',
    flex: 1,
  },
  permissionText: {
    fontSize: 11,
    color: '#991b1b',
    fontWeight: '600',
    flex: 1,
  },
  queueBadge: {
    backgroundColor: '#d97706',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
  },
  queueBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 'bold',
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