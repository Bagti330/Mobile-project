import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Linking,
  ActivityIndicator,
} from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useNetworkStore } from '../store/useNetworkStore';

interface StatusBannerProps {
  permissionError: string | null;
}

export const StatusBanner = React.memo(({ permissionError }: StatusBannerProps) => {
  const isOnline = useNetworkStore((state) => state.isOnline);
  const isSyncing = useNetworkStore((state) => state.isSyncing);
  const queueCount = useNetworkStore((state) => state.pendingQueue.length);

  const isOffline = !isOnline;
  const showSyncBanner = !isOffline && (isSyncing || queueCount > 0);
  const hasVisibleBanner = isOffline || showSyncBanner || Boolean(permissionError);

  return (
    <View style={hasVisibleBanner ? styles.container : styles.emptyContainer}>
      {isOffline && (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          style={[styles.banner, styles.offlineBanner]}
        >
          <Text style={styles.bannerText}>
            Mode Offline{queueCount > 0 ? ` - ${queueCount} laporan dalam antrean` : ''}
          </Text>
          {queueCount > 0 && (
            <View style={styles.queueBadge}>
              <Text style={styles.queueBadgeText}>{queueCount} Tertunda</Text>
            </View>
          )}
        </Animated.View>
      )}

      {showSyncBanner && (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          style={[styles.banner, styles.syncBanner]}
        >
          <ActivityIndicator size="small" color="#0369a1" style={styles.syncIndicator} />
          <Text style={styles.syncText}>
            Menyinkronkan {queueCount > 0 ? `${queueCount} laporan tertunda` : 'data'} ke server...
          </Text>
        </Animated.View>
      )}

      {permissionError && (
        <Animated.View
          entering={FadeInUp.duration(220)}
          exiting={FadeOutUp.duration(180)}
          style={[styles.banner, styles.permissionBanner]}
        >
          <Text style={styles.permissionText} numberOfLines={2}>
            {permissionError}
          </Text>
          <TouchableOpacity
            onPress={() => Linking.openSettings()}
            style={styles.settingsBtn}
          >
            <Text style={styles.settingsText}>Buka Pengaturan</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </View>
  );
});

StatusBanner.displayName = 'StatusBanner';

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    gap: 6,
  },
  emptyContainer: {
    marginTop: 0,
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
  syncIndicator: {
    marginRight: 8,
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
