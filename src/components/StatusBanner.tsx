import React, { useCallback, useMemo } from 'react';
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
import { useAuthStore } from '../store/useAuthStore';
import { useReportStore } from '../store/useReportStore';

interface StatusBannerProps {
  permissionError: string | null;
  dataError?: string | null;
}

const ACTION_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

export const StatusBanner = React.memo(
  ({ permissionError, dataError = null }: StatusBannerProps) => {
    const isOnline = useNetworkStore((state) => state.isOnline);
    const isSyncing = useNetworkStore((state) => state.isSyncing);
    const queueCount = useNetworkStore((state) => state.pendingQueue.length);
    const networkError = useNetworkStore((state) => state.lastError);
    const networkSyncError = useNetworkStore((state) => state.lastSyncError);
    const clearNetworkError = useNetworkStore((state) => state.clearError);

    const authError = useAuthStore((state) => state.lastError);
    const clearAuthError = useAuthStore((state) => state.clearError);

    const reportError = useReportStore((state) => state.lastError);
    const clearReportError = useReportStore((state) => state.clearError);

    const isOffline = !isOnline;
    const showSyncBanner = !isOffline && (isSyncing || queueCount > 0);
    const activeError = useMemo(
      () =>
        dataError ??
        networkSyncError ??
        networkError ??
        authError ??
        reportError ??
        null,
      [authError, dataError, networkError, networkSyncError, reportError]
    );
    const hasStoreError = Boolean(
      networkSyncError || networkError || authError || reportError
    );

    const hasVisibleBanner =
      isOffline || showSyncBanner || Boolean(permissionError) || Boolean(activeError);

    const handleOpenSettings = useCallback(() => {
      void Linking.openSettings().catch((error: unknown) => {
        console.error('Gagal membuka pengaturan perangkat:', error);
      });
    }, []);

    const handleDismissError = useCallback(() => {
      clearNetworkError();
      clearAuthError();
      clearReportError();
    }, [clearAuthError, clearNetworkError, clearReportError]);

    const containerStyle = useMemo(
      () => (hasVisibleBanner ? styles.container : styles.emptyContainer),
      [hasVisibleBanner]
    );

    return (
      <View style={containerStyle}>
        {isOffline && (
          <Animated.View
            entering={FadeInUp.duration(220)}
            exiting={FadeOutUp.duration(180)}
            style={[styles.banner, styles.offlineBanner]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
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
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <ActivityIndicator size="small" color="#047857" style={styles.syncIndicator} />
            <Text style={styles.syncText}>
              Menyinkronkan {queueCount > 0 ? `${queueCount} laporan tertunda` : 'data'} ke server...
            </Text>
          </Animated.View>
        )}

        {activeError && (
          <Animated.View
            entering={FadeInUp.duration(220)}
            exiting={FadeOutUp.duration(180)}
            style={[styles.banner, styles.errorBanner]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.permissionText} numberOfLines={2}>
              {activeError}
            </Text>
            {hasStoreError && (
              <TouchableOpacity
                onPress={handleDismissError}
                style={styles.dismissBtn}
                hitSlop={ACTION_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Tutup pesan kesalahan"
              >
                <Text style={styles.dismissText}>Tutup</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        )}

        {permissionError && (
          <Animated.View
            entering={FadeInUp.duration(220)}
            exiting={FadeOutUp.duration(180)}
            style={[styles.banner, styles.permissionBanner]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.permissionText} numberOfLines={2}>
              {permissionError}
            </Text>
            <TouchableOpacity
              onPress={handleOpenSettings}
              style={styles.settingsBtn}
              hitSlop={ACTION_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel="Buka pengaturan izin perangkat"
            >
              <Text style={styles.settingsText}>Buka Pengaturan</Text>
            </TouchableOpacity>
          </Animated.View>
        )}
      </View>
    );
  }
);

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
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offlineBanner: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#D97706',
  },
  syncBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    justifyContent: 'flex-start',
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  syncIndicator: {
    marginRight: 8,
  },
  permissionBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#DC2626',
  },
  bannerText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
    flex: 1,
  },
  syncText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '600',
    flex: 1,
  },
  permissionText: {
    fontSize: 11,
    color: '#991B1B',
    fontWeight: '600',
    flex: 1,
  },
  queueBadge: {
    backgroundColor: '#D97706',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
  },
  queueBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  dismissBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  dismissText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  settingsBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 8,
  },
  settingsText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
});
