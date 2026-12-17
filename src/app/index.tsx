import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Platform,
  Pressable,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useReportStore } from '../store/useReportStore';
import { useAuthStore } from '../store/useAuthStore';
import { useNetworkStore } from '../store/useNetworkStore';
import { useLocationTracking } from '../hooks/useLocationTracking';
import { useNetworkSync } from '../hooks/useNetworkSync';
import { useReportSearch } from '../hooks/useReportSearch';
import { CustomMarker } from '../components/CustomMarker';
import { ReportDetailCard } from '../components/ReportDetailCard';
import { AddReportModal } from '../components/AddReportModal';
import { StatusBanner } from '../components/StatusBanner';
import { SearchFilterBar } from '../components/SearchFilterBar';
import {
  MapHeaderSkeleton,
  ReportCardSkeleton,
} from '../components/SkeletonLoader';
import {
  ReportCategory,
  SeverityLevel,
  ReportItem,
} from '../types/report';
import { checkSavedFiles } from '../services/checkStorage';
import {
  subscribeToReportStream,
  syncReportToServer,
} from '../services/reportSync';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const isWeb = Platform.OS === 'web';

export default function HomeScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;
  const isSplitWebLayout = isWeb && isLandscape && width >= 768;

  const {
    reports,
    selectedReport,
    setSelectedReport,
    addReport,
  } = useReportStore();

  const hydrateAuth = useAuthStore((state) => state.hydrateAuth);
  const saveCredentials = useAuthStore((state) => state.saveCredentials);
  const token = useAuthStore((state) => state.token);
  const reporterName = useAuthStore((state) => state.reporterName);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  const enqueueOfflineReport = useNetworkStore((state) => state.enqueueOfflineReport);
  const flushQueue = useNetworkStore((state) => state.flushQueue);

  const syncReport = useCallback(
    (item: Parameters<typeof syncReportToServer>[0]) =>
      syncReportToServer(item, useAuthStore.getState().token),
    []
  );
  useNetworkSync(syncReport);

  const { location, errorMsg, isLoading: isLocationLoading } = useLocationTracking();

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'Semua'>('Semua');

  const [isHeaderExpanded, setIsHeaderExpanded] = useState(true);
  const [isListExpanded, setIsListExpanded] = useState(true);

  const fabScale = useSharedValue(1);

  useEffect(() => {
    return () => {
      cancelAnimation(fabScale);
    };
  }, [fabScale]);

  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const handleFabPressIn = useCallback(() => {
    fabScale.value = withSpring(0.92, {
      damping: 15,
      stiffness: 320,
      mass: 0.6,
    });
  }, [fabScale]);

  const handleFabPressOut = useCallback(() => {
    fabScale.value = withSpring(1, {
      damping: 14,
      stiffness: 260,
      mass: 0.6,
    });
  }, [fabScale]);

  const toggleHeader = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsHeaderExpanded((prev) => !prev);
  }, []);

  const toggleList = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsListExpanded((prev) => !prev);
  }, []);

  const searchedReports = useReportSearch(reports, searchQuery);

  const filteredReports = useMemo(() => {
    if (selectedCategory === 'Semua') return searchedReports;
    return searchedReports.filter((item) => item.category === selectedCategory);
  }, [searchedReports, selectedCategory]);

  const handleSelectReport = useCallback(
    (item: ReportItem) => {
      setSelectedReport(item);
    },
    [setSelectedReport]
  );

  const handleCloseDetail = useCallback(() => {
    setSelectedReport(null);
  }, [setSelectedReport]);

  useEffect(() => {
    setIsMounted(true);
    void hydrateAuth();
  }, [hydrateAuth]);

  useEffect(() => {
    if (!isWeb) {
      void checkSavedFiles();
    }
  }, []);

  useEffect(
    () =>
      subscribeToReportStream(
        (report) => addReport(report),
        (error) => console.error('Stream laporan real-time:', error)
      ),
    [addReport]
  );

  const currentLat = location ? location.coords.latitude : -7.96662;
  const currentLon = location ? location.coords.longitude : 112.63263;

  const handleAddReport = useCallback(
    async (
      title: string,
      category: ReportCategory,
      severity: SeverityLevel,
      description: string,
      nik: string,
      photoUri?: string
    ) => {
      await saveCredentials({
        nik,
        token: token ?? 'local-session-token',
        reporterName: reporterName ?? 'Pelapor Warga',
      });

      const newReport: ReportItem = {
        id: Date.now().toString(),
        title,
        category,
        severity,
        description,
        timestamp: 'Baru saja',
        reporterNik: nik,
        photoUri,
        coordinate: {
          latitude: currentLat,
          longitude: currentLon,
        },
      };

      addReport(newReport);
      await enqueueOfflineReport(newReport);
      await flushQueue(syncReport);
    },
    [
      saveCredentials,
      token,
      reporterName,
      currentLat,
      currentLon,
      addReport,
      enqueueOfflineReport,
      flushQueue,
      syncReport,
    ]
  );

  const headerTopOffset = isWeb ? 16 : Math.max(insets.top + 6, 12);
  const horizontalLeftOffset = Math.max(insets.left + 12, 16);
  const horizontalRightOffset = Math.max(insets.right + 12, 16);
  const nativeLandscapeHeaderMaxWidth = Math.min(
    width - horizontalLeftOffset - horizontalRightOffset,
    520
  );
  const fabBottomOffset = isWeb
    ? 24
    : Math.max(insets.bottom + (isLandscape ? 14 : 20), isLandscape ? 18 : 30);
  const fabRightOffset = Math.max(insets.right + 16, 20);

  const renderAnimatedFab = () => {
    if (selectedReport) {
      return null;
    }

    return (
      <Animated.View
        style={[
          styles.fabContainer,
          {
            bottom: fabBottomOffset,
            right: fabRightOffset,
          },
          fabAnimatedStyle,
        ]}
      >
        <Pressable
          style={[
            styles.fabButton,
            isCompactLandscape && styles.fabButtonCompact,
          ]}
          onPress={() => setIsModalVisible(true)}
          onPressIn={handleFabPressIn}
          onPressOut={handleFabPressOut}
        >
          <Text style={styles.fabIcon}>+</Text>
          <Text style={styles.fabText}>Buat Laporan</Text>
        </Pressable>
      </Animated.View>
    );
  };

  if (!isHydrated || (isWeb && !isMounted)) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.skeletonScreen}>
          <MapHeaderSkeleton />
          <View
            style={[
              styles.skeletonListGroup,
              isLandscape && styles.skeletonListLandscape,
            ]}
          >
            <ReportCardSkeleton style={isLandscape ? styles.skeletonCardLandscape : undefined} />
            <ReportCardSkeleton style={isLandscape ? styles.skeletonCardLandscape : undefined} />
            <ReportCardSkeleton style={isLandscape ? styles.skeletonCardLandscape : undefined} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (isWeb) {
    const headerReservedHeight = isHeaderExpanded
      ? isCompactLandscape
        ? 142
        : 158
      : 76;
    const stackedMapHeight = isListExpanded
      ? Math.max(height * (isLandscape ? 0.48 : 0.52), 240)
      : Math.max(height - headerReservedHeight - 64, 340);
    const splitSidePanelWidth = isListExpanded
      ? Math.min(Math.round(width * 0.36), 400)
      : 210;

    const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
      currentLon - 0.02
    }%2C${currentLat - 0.02}%2C${currentLon + 0.02}%2C${
      currentLat + 0.02
    }&layer=mapnik&marker=${currentLat}%2C${currentLon}`;

    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View
          style={[
            styles.headerContainer,
            {
              top: headerTopOffset,
              left: horizontalLeftOffset,
              right: horizontalRightOffset,
              padding: isCompactLandscape ? 10 : 14,
            },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleGroup}>
              <Text style={styles.headerTitle}>Civic Pulse (Web Preview)</Text>
              {isHeaderExpanded && !isCompactLandscape && (
                <Text style={styles.headerSubtitle}>
                  Pantau & Laporkan Infrastruktur Kota
                </Text>
              )}
            </View>

            <TouchableOpacity
              onPress={toggleHeader}
              style={styles.toggleBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.toggleBtnText}>
                {isHeaderExpanded ? 'Tutup Filter' : 'Cari & Filter'}
              </Text>
            </TouchableOpacity>
          </View>

          {isHeaderExpanded && (
            <SearchFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
          )}

          <StatusBanner permissionError={errorMsg} />
        </View>

        <View
          style={[
            styles.webContentWrapper,
            isSplitWebLayout && styles.webContentSplit,
            { marginTop: headerReservedHeight },
          ]}
        >
          <View
            style={
              isSplitWebLayout
                ? styles.webMapSplitPane
                : {
                    width: '100%',
                    height: stackedMapHeight,
                    overflow: 'hidden',
                  }
            }
          >
            <iframe
              src={osmUrl}
              width={isSplitWebLayout ? width - splitSidePanelWidth : width}
              height={isSplitWebLayout ? height - headerReservedHeight : stackedMapHeight}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                display: 'block',
              }}
              title="Civic Pulse Web Map"
            />
          </View>

          <View
            style={[
              styles.webListSection,
              isSplitWebLayout
                ? [styles.webListSplitPane, { width: splitSidePanelWidth }]
                : !isListExpanded && styles.webListCollapsed,
            ]}
          >
            <TouchableOpacity
              onPress={toggleList}
              style={styles.listHeaderToggle}
              activeOpacity={0.75}
            >
              <Text style={styles.webListTitle}>
                Daftar Laporan Masuk ({filteredReports.length})
              </Text>
              <Text style={styles.listToggleHint}>
                {isListExpanded ? 'Perkecil' : 'Tampilkan Daftar'}
              </Text>
            </TouchableOpacity>

            {isListExpanded && (
              <ScrollView showsVerticalScrollIndicator={false}>
                {isLocationLoading && (
                  <ReportCardSkeleton style={styles.inlineSkeletonGap} />
                )}
                {filteredReports.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleSelectReport(item)}
                    style={styles.webListItem}
                  >
                    <View style={styles.webItemTextGroup}>
                      <Text style={styles.webItemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.webItemSub}>
                        {item.category} - {item.timestamp}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.severityBadge,
                        item.severity === 'Tinggi'
                          ? styles.bgRed
                          : item.severity === 'Sedang'
                          ? styles.bgOrange
                          : styles.bgGreen,
                      ]}
                    >
                      <Text style={styles.severityText}>{item.severity}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {filteredReports.length === 0 && (
                  <Text style={styles.emptySearchText}>
                    Tidak ada laporan yang cocok.
                  </Text>
                )}
              </ScrollView>
            )}
          </View>
        </View>

        {renderAnimatedFab()}

        <ReportDetailCard
          report={selectedReport}
          onClose={handleCloseDetail}
        />

        <AddReportModal
          visible={isModalVisible}
          onClose={() => setIsModalVisible(false)}
          onSubmit={handleAddReport}
        />
      </SafeAreaView>
    );
  }

  const MapView = require('react-native-maps').default;
  const PROVIDER_DEFAULT = require('react-native-maps').PROVIDER_DEFAULT;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View
        style={[
          styles.headerContainer,
          {
            top: headerTopOffset,
            left: horizontalLeftOffset,
            right: isLandscape ? undefined : horizontalRightOffset,
            width: isLandscape ? nativeLandscapeHeaderMaxWidth : undefined,
            padding: isCompactLandscape ? 10 : 14,
          },
        ]}
      >
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.headerTitle}>Civic Pulse</Text>
            {isHeaderExpanded && !isCompactLandscape && (
              <Text style={styles.headerSubtitle}>
                Pantau & Laporkan Infrastruktur Kota
              </Text>
            )}
          </View>

          <TouchableOpacity
            onPress={toggleHeader}
            style={styles.toggleBtn}
            activeOpacity={0.75}
          >
            <Text style={styles.toggleBtnText}>
              {isHeaderExpanded ? 'Tutup' : 'Cari'}
            </Text>
          </TouchableOpacity>
        </View>

        {isHeaderExpanded && (
          <SearchFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        )}

        <StatusBanner permissionError={errorMsg} />
      </View>

      <MapView
        provider={PROVIDER_DEFAULT}
        style={{ width, height }}
        region={{
          latitude: currentLat,
          longitude: currentLon,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        showsUserLocation={true}
        showsMyLocationButton={true}
        onPress={handleCloseDetail}
      >
        {filteredReports.map((report) => (
          <CustomMarker
            key={report.id}
            report={report}
            onSelect={handleSelectReport}
          />
        ))}
      </MapView>

      {isLocationLoading && !selectedReport && (
        <View
          style={[
            styles.nativeLocationSkeleton,
            {
              left: horizontalLeftOffset,
              right: isLandscape ? undefined : horizontalRightOffset,
              width: isLandscape ? Math.min(width * 0.48, 380) : undefined,
              bottom: Math.max(insets.bottom + (isLandscape ? 70 : 84), 84),
            },
          ]}
        >
          <ReportCardSkeleton />
        </View>
      )}

      {renderAnimatedFab()}

      <ReportDetailCard
        report={selectedReport}
        onClose={handleCloseDetail}
      />

      <AddReportModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onSubmit={handleAddReport}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  skeletonScreen: {
    flex: 1,
    padding: 16,
    gap: 16,
  },
  skeletonListGroup: {
    gap: 12,
  },
  skeletonListLandscape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skeletonCardLandscape: {
    flexBasis: '48%',
    flexGrow: 1,
  },
  inlineSkeletonGap: {
    marginBottom: 10,
  },
  nativeLocationSkeleton: {
    position: 'absolute',
    zIndex: 15,
  },
  headerContainer: {
    position: 'absolute',
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  toggleBtn: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369a1',
  },
  webContentWrapper: {
    flex: 1,
  },
  webContentSplit: {
    flexDirection: 'row',
  },
  webMapSplitPane: {
    flex: 1,
    height: '100%',
    overflow: 'hidden',
  },
  webListSection: {
    flex: 1,
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  webListSplitPane: {
    flex: 0,
    borderTopWidth: 0,
    borderLeftWidth: 1,
  },
  webListCollapsed: {
    flex: 0,
    paddingVertical: 12,
  },
  listHeaderToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  webListTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#0f172a',
    flexShrink: 1,
  },
  listToggleHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284c7',
  },
  emptySearchText: {
    paddingVertical: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  webListItem: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  webItemTextGroup: {
    flex: 1,
  },
  webItemTitle: {
    fontWeight: '600',
    fontSize: 14,
    color: '#1e293b',
  },
  webItemSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  severityText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  bgRed: { backgroundColor: '#ef4444' },
  bgOrange: { backgroundColor: '#f59e0b' },
  bgGreen: { backgroundColor: '#10b981' },
  fabContainer: {
    position: 'absolute',
    zIndex: 20,
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    elevation: 6,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  fabButtonCompact: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  fabIcon: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
    marginRight: 6,
  },
  fabText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
