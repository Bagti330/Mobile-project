import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ComponentType,
  type ReactNode,
} from 'react';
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
  type StyleProp,
  type ViewStyle,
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
import { WebMapView } from '../components/WebMapView';
import {
  MapHeaderSkeleton,
  ReportCardSkeleton,
  SkeletonBox,
} from '../components/SkeletonLoader';
import {
  ReportCategory,
  SeverityLevel,
  ReportItem,
} from '../types/report';
import { checkSavedFiles } from '../services/checkStorage';
import {
  fetchInitialReports,
  subscribeToReportStream,
  syncReportToServer,
  type ReportStreamStatus,
} from '../services/reportSync';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface NativeMapViewProps {
  provider?: string;
  style?: StyleProp<ViewStyle>;
  mapPadding?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  region: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}

interface NativeMapsModule {
  default: ComponentType<NativeMapViewProps>;
  PROVIDER_DEFAULT?: string;
}

interface ReportListItemProps {
  item: ReportItem;
  isSelected: boolean;
  onSelect: (report: ReportItem) => void;
}

const isWeb = Platform.OS === 'web';
const DEFAULT_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

const nativeMapsModule: NativeMapsModule | null = isWeb
  ? null
  : (require('react-native-maps') as NativeMapsModule);

const getSeverityBadgeStyle = (severity: SeverityLevel): ViewStyle => {
  if (severity === 'Tinggi') {
    return styles.bgRed;
  }
  if (severity === 'Sedang') {
    return styles.bgOrange;
  }
  return styles.bgGreen;
};

const ReportListItem = React.memo(
  ({ item, isSelected, onSelect }: ReportListItemProps) => {
    const handlePress = useCallback(() => {
      onSelect(item);
    }, [item, onSelect]);

    const itemStyle = useMemo(
      () => [styles.webListItem, isSelected && styles.webListItemSelected],
      [isSelected]
    );

    const badgeStyle = useMemo(
      () => [styles.severityBadge, getSeverityBadgeStyle(item.severity)],
      [item.severity]
    );

    const accessibilityState = useMemo(
      () => ({ selected: isSelected }),
      [isSelected]
    );

    return (
      <TouchableOpacity
        onPress={handlePress}
        style={itemStyle}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Laporan ${item.title}, kategori ${item.category}, tingkat bahaya ${item.severity}`}
        accessibilityState={accessibilityState}
      >
        <View style={styles.webItemTextGroup}>
          <Text style={styles.webItemTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.webItemSub} numberOfLines={1}>
            {item.category} - {item.timestamp}
          </Text>
        </View>

        <View style={badgeStyle}>
          <Text style={styles.severityText}>{item.severity}</Text>
        </View>
      </TouchableOpacity>
    );
  }
);

ReportListItem.displayName = 'ReportListItem';

export default function HomeScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;
  const isSplitWebLayout = isWeb && isLandscape && width >= 768;
  const isHorizontalFilterBar = isWeb && width >= 860;

  const reports = useReportStore((state) => state.reports);
  const selectedReport = useReportStore((state) => state.selectedReport);
  const setSelectedReport = useReportStore((state) => state.setSelectedReport);
  const addReport = useReportStore((state) => state.addReport);

  const hydrateAuth = useAuthStore((state) => state.hydrateAuth);
  const saveCredentials = useAuthStore((state) => state.saveCredentials);
  const isHydrated = useAuthStore((state) => state.isHydrated);

  const enqueueOfflineReport = useNetworkStore((state) => state.enqueueOfflineReport);
  const isSyncing = useNetworkStore((state) => state.isSyncing);

  const syncReport = useCallback(
    (item: Parameters<typeof syncReportToServer>[0]) =>
      syncReportToServer(item, useAuthStore.getState().token),
    []
  );
  useNetworkSync(syncReport);

  const { location, errorMsg, isLoadingLocation } = useLocationTracking();

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isLoadingCloudReports, setIsLoadingCloudReports] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'Semua'>('Semua');
  const [streamStatus, setStreamStatus] = useState<ReportStreamStatus>('idle');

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

  const handleOpenModal = useCallback(() => {
    setIsModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalVisible(false);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('Semua');
  }, []);

  const toggleHeader = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsHeaderExpanded((prev) => !prev);
  }, []);

  const toggleList = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsListExpanded((prev) => !prev);
  }, []);

  const {
    results: searchedReports,
    isSearching,
    searchError,
  } = useReportSearch(reports, searchQuery);

  const filteredReports = useMemo(() => {
    if (selectedCategory === 'Semua') return searchedReports;
    return searchedReports.filter((item) => item.category === selectedCategory);
  }, [searchedReports, selectedCategory]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 || selectedCategory !== 'Semua';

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
    let isActive = true;

    const loadCloudReports = async () => {
      setIsLoadingCloudReports(true);
      try {
        const remoteReports = await fetchInitialReports();
        if (!isActive || remoteReports.length === 0) {
          return;
        }
        for (let index = remoteReports.length - 1; index >= 0; index -= 1) {
          addReport(remoteReports[index]);
        }
      } catch (error: unknown) {
        console.error('Gagal memuat laporan awal dari cloud:', error);
      } finally {
        if (isActive) {
          setIsLoadingCloudReports(false);
        }
      }
    };

    void loadCloudReports();

    return () => {
      isActive = false;
    };
  }, [addReport]);

  useEffect(() => {
    if (!isWeb) {
      void checkSavedFiles();
    }
  }, []);

  useEffect(
    () =>
      subscribeToReportStream(
        (report) => addReport(report),
        (error) => console.error('Stream laporan real-time:', error),
        (status) => setStreamStatus(status)
      ),
    [addReport]
  );

  const currentLat = location ? location.coords.latitude : -7.96662;
  const currentLon = location ? location.coords.longitude : 112.63263;
  const userCoordinate = useMemo(
    () => ({
      latitude: currentLat,
      longitude: currentLon,
    }),
    [currentLat, currentLon]
  );

  const isStreamConnecting = streamStatus === 'connecting';
  const isDataBusy =
    isSearching ||
    isSyncing ||
    isLoadingLocation ||
    isStreamConnecting ||
    isLoadingCloudReports;

  const handleAddReport = useCallback(
    async (
      title: string,
      category: ReportCategory,
      severity: SeverityLevel,
      description: string,
      nik: string,
      photoUri?: string
    ) => {
      const { token, reporterName } = useAuthStore.getState();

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

      const currentlyOnline = useNetworkStore.getState().isOnline;
      if (currentlyOnline) {
        try {
          await syncReportToServer(newReport, token);
        } catch (error: unknown) {
          console.error(
            'Pengiriman langsung gagal, laporan dipindahkan ke antrean offline:',
            error
          );
          await enqueueOfflineReport(newReport);
        }
      } else {
        await enqueueOfflineReport(newReport);
      }
    },
    [
      saveCredentials,
      currentLat,
      currentLon,
      addReport,
      enqueueOfflineReport,
    ]
  );

  const headerTopOffset = Math.max(insets.top + 6, 12);
  const horizontalLeftOffset = Math.max(insets.left + 12, 16);
  const horizontalRightOffset = Math.max(insets.right + 12, 16);

  const nativeHeaderStyle = useMemo<ViewStyle>(
    () => ({
      top: headerTopOffset,
      left: horizontalLeftOffset,
      right: isLandscape ? undefined : horizontalRightOffset,
      width: isLandscape
        ? Math.min(width - horizontalLeftOffset - horizontalRightOffset, 520)
        : undefined,
      padding: isCompactLandscape ? 10 : 14,
    }),
    [
      headerTopOffset,
      horizontalLeftOffset,
      horizontalRightOffset,
      isCompactLandscape,
      isLandscape,
      width,
    ]
  );

  const nativeMapPadding = useMemo(
    () => ({
      top: insets.top + (isLandscape ? (isCompactLandscape ? 72 : 96) : 132),
      right: insets.right + (isLandscape ? 88 : 16),
      bottom: insets.bottom + (isLandscape ? 64 : 84),
      left: insets.left + 16,
    }),
    [
      insets.bottom,
      insets.left,
      insets.right,
      insets.top,
      isCompactLandscape,
      isLandscape,
    ]
  );

  const nativeMapStyle = useMemo<ViewStyle>(
    () => ({ width, height }),
    [height, width]
  );

  const nativeMapRegion = useMemo(
    () => ({
      latitude: currentLat,
      longitude: currentLon,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }),
    [currentLat, currentLon]
  );

  const nativeOverlayPositionStyle = useMemo<ViewStyle>(
    () => ({
      left: horizontalLeftOffset,
      right: isLandscape ? undefined : horizontalRightOffset,
      width: isLandscape ? Math.min(width * 0.48, 380) : undefined,
      bottom: Math.max(insets.bottom + (isLandscape ? 70 : 84), 84),
    }),
    [
      horizontalLeftOffset,
      horizontalRightOffset,
      insets.bottom,
      isLandscape,
      width,
    ]
  );

  const fabPositionStyle = useMemo<ViewStyle>(
    () => ({
      bottom: isWeb
        ? 52
        : Math.max(insets.bottom + (isLandscape ? 14 : 20), isLandscape ? 18 : 30),
      right: isWeb ? 24 : Math.max(insets.right + 16, 20),
    }),
    [insets.bottom, insets.right, isLandscape]
  );

  const webHeaderCardStyle = useMemo(
    () => [styles.webHeaderCard, isCompactLandscape && styles.webHeaderCardCompact],
    [isCompactLandscape]
  );

  const webContentStyle = useMemo(
    () => [styles.webContentWrapper, isSplitWebLayout && styles.webContentSplit],
    [isSplitWebLayout]
  );

  const webMapPaneStyle = useMemo(
    () =>
      isSplitWebLayout
        ? styles.webMapSplitPane
        : [styles.webMapStackedPane, !isListExpanded && styles.webMapStackedFull],
    [isListExpanded, isSplitWebLayout]
  );

  const webListPaneStyle = useMemo(
    () => [
      styles.webListSection,
      isSplitWebLayout
        ? [styles.webListSplitPane, { width: isListExpanded ? 360 : 210 }]
        : !isListExpanded && styles.webListCollapsed,
    ],
    [isListExpanded, isSplitWebLayout]
  );

  const headerExpandedA11yState = useMemo(
    () => ({ expanded: isHeaderExpanded }),
    [isHeaderExpanded]
  );

  const listExpandedA11yState = useMemo(
    () => ({ expanded: isListExpanded }),
    [isListExpanded]
  );

  const fabButtonStyle = useMemo(
    () => [styles.fabButton, isCompactLandscape && styles.fabButtonCompact],
    [isCompactLandscape]
  );

  const renderAnimatedFab = () => {
    if (selectedReport) {
      return null;
    }

    return (
      <Animated.View
        style={[styles.fabContainer, fabPositionStyle, fabAnimatedStyle]}
      >
        <Pressable
          style={fabButtonStyle}
          onPress={handleOpenModal}
          onPressIn={handleFabPressIn}
          onPressOut={handleFabPressOut}
          hitSlop={DEFAULT_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Buat laporan baru"
          accessibilityHint="Membuka formulir untuk mengirim laporan warga baru"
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
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.webTopBarWrapper}>
          <View style={webHeaderCardStyle}>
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
                hitSlop={DEFAULT_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={
                  isHeaderExpanded ? 'Tutup pencarian dan filter' : 'Buka pencarian dan filter'
                }
                accessibilityState={headerExpandedA11yState}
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
                horizontal={isHorizontalFilterBar}
              />
            )}

            <StatusBanner permissionError={errorMsg} dataError={searchError} />
          </View>
        </View>

        <View style={webContentStyle}>
          <View style={webMapPaneStyle}>
            <WebMapView
              reports={filteredReports}
              selectedReport={selectedReport}
              userLocation={userCoordinate}
              onSelectReport={handleSelectReport}
              onClearSelection={handleCloseDetail}
              showOverlayPanel={false}
            />
          </View>

          <View style={webListPaneStyle}>
            <TouchableOpacity
              onPress={toggleList}
              style={styles.listHeaderToggle}
              activeOpacity={0.75}
              hitSlop={DEFAULT_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={
                isListExpanded ? 'Perkecil daftar laporan' : 'Tampilkan daftar laporan'
              }
              accessibilityState={listExpandedA11yState}
            >
              <Text style={styles.webListTitle} numberOfLines={1}>
                Daftar Laporan ({filteredReports.length})
              </Text>
              <Text style={styles.listToggleHint}>
                {isListExpanded ? 'Perkecil' : 'Tampilkan'}
              </Text>
            </TouchableOpacity>

            {isListExpanded && (
              <ScrollView
                style={styles.webListScroll}
                contentContainerStyle={styles.webListScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {isSearching ? (
                  <View style={styles.searchSkeletonGroup}>
                    <SkeletonBox width="45%" height={12} borderRadius={6} />
                    <ReportCardSkeleton />
                    <ReportCardSkeleton />
                  </View>
                ) : (
                  <>
                    {(isSyncing ||
                      isLoadingLocation ||
                      isStreamConnecting ||
                      isLoadingCloudReports) && (
                      <ReportCardSkeleton style={styles.inlineSkeletonGap} />
                    )}
                    {filteredReports.map((item) => (
                      <ReportListItem
                        key={item.id}
                        item={item}
                        isSelected={selectedReport?.id === item.id}
                        onSelect={handleSelectReport}
                      />
                    ))}
                    {filteredReports.length === 0 && (
                      <View style={styles.emptyStateCard}>
                        <Text style={styles.emptySearchTitle}>
                          Tidak ada laporan yang cocok
                        </Text>
                        <Text style={styles.emptySearchSub}>
                          {hasActiveFilter
                            ? 'Coba ubah kata kunci pencarian atau pilih kategori lain.'
                            : 'Belum ada laporan warga yang tercatat di area ini.'}
                        </Text>
                        {hasActiveFilter && (
                          <TouchableOpacity
                            style={styles.resetFilterBtn}
                            onPress={handleResetFilters}
                            activeOpacity={0.8}
                            hitSlop={DEFAULT_HIT_SLOP}
                            accessibilityRole="button"
                            accessibilityLabel="Reset filter dan pencarian laporan"
                          >
                            <Text style={styles.resetFilterText}>Reset Filter</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </>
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
          onClose={handleCloseModal}
          onSubmit={handleAddReport}
        />
      </SafeAreaView>
    );
  }

  const NativeMapView = nativeMapsModule?.default;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={[styles.headerContainer, nativeHeaderStyle]}>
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
            hitSlop={DEFAULT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={
              isHeaderExpanded ? 'Tutup pencarian dan filter' : 'Buka pencarian dan filter'
            }
            accessibilityState={headerExpandedA11yState}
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

        <StatusBanner permissionError={errorMsg} dataError={searchError} />
      </View>

      {NativeMapView ? (
        <NativeMapView
          provider={nativeMapsModule?.PROVIDER_DEFAULT}
          style={nativeMapStyle}
          mapPadding={nativeMapPadding}
          region={nativeMapRegion}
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
        </NativeMapView>
      ) : (
        <View style={styles.mapFallbackContainer}>
          <Text style={styles.emptySearchTitle}>Peta tidak tersedia</Text>
          <Text style={styles.emptySearchSub}>
            Modul peta perangkat tidak dapat dimuat saat ini.
          </Text>
        </View>
      )}

      {isDataBusy && !selectedReport && (
        <View
          pointerEvents="none"
          style={[styles.nativeLocationSkeleton, nativeOverlayPositionStyle]}
        >
          <ReportCardSkeleton />
        </View>
      )}

      {!isDataBusy && !selectedReport && filteredReports.length === 0 && hasActiveFilter && (
        <View style={[styles.nativeEmptyOverlay, nativeOverlayPositionStyle]}>
          <Text style={styles.nativeEmptyText}>
            Tidak ada laporan cocok dengan filter aktif.
          </Text>
          <TouchableOpacity
            style={styles.resetFilterBtn}
            onPress={handleResetFilters}
            activeOpacity={0.8}
            hitSlop={DEFAULT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Reset filter dan pencarian laporan"
          >
            <Text style={styles.resetFilterText}>Reset Filter</Text>
          </TouchableOpacity>
        </View>
      )}

      {renderAnimatedFab()}

      <ReportDetailCard
        report={selectedReport}
        onClose={handleCloseDetail}
      />

      <AddReportModal
        visible={isModalVisible}
        onClose={handleCloseModal}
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
  searchSkeletonGroup: {
    gap: 10,
  },
  inlineSkeletonGap: {
    marginBottom: 10,
  },
  nativeLocationSkeleton: {
    position: 'absolute',
    zIndex: 15,
  },
  nativeEmptyOverlay: {
    position: 'absolute',
    zIndex: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    elevation: 4,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  nativeEmptyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  mapFallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f1f5f9',
  },
  webTopBarWrapper: {
    width: '100%',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    zIndex: 10,
  },
  webHeaderCard: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  webHeaderCardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  headerContainer: {
    position: 'absolute',
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 4,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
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
    minHeight: 0,
    width: '100%',
    overflow: 'hidden',
  },
  webContentSplit: {
    flexDirection: 'row',
  },
  webMapSplitPane: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
  },
  webMapStackedPane: {
    flex: 1.15,
    minHeight: 240,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
  },
  webMapStackedFull: {
    flex: 1,
  },
  webListSection: {
    flex: 0.85,
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  webListSplitPane: {
    flex: 0,
    flexShrink: 0,
    height: '100%',
    borderTopWidth: 0,
    borderLeftWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  webListCollapsed: {
    flex: 0,
    paddingVertical: 12,
  },
  webListScroll: {
    flex: 1,
  },
  webListScrollContent: {
    paddingBottom: 104,
    gap: 8,
  },
  listHeaderToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 8,
  },
  webListTitle: {
    fontWeight: 'bold',
    fontSize: 15,
    color: '#0f172a',
    flexShrink: 1,
  },
  listToggleHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0284c7',
  },
  emptyStateCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptySearchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    textAlign: 'center',
  },
  emptySearchSub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 4,
    backgroundColor: '#0284c7',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  resetFilterText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  webListItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    minHeight: 62,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  webListItemSelected: {
    backgroundColor: '#e0f2fe',
    borderColor: '#0284c7',
  },
  webItemTextGroup: {
    flex: 1,
    minWidth: 0,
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
    flexShrink: 0,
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
