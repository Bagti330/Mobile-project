import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ComponentType,
  type ReactNode,
  type Ref,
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
import { StatusBar } from 'expo-status-bar';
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

type NativeMapLayerType = 'hybrid' | 'standard';

type NativeMapViewMapType = 'hybrid' | 'hybridFlyover' | 'standard';

interface NativeMapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface NativeMapHandle {
  animateToRegion: (region: NativeMapRegion, duration?: number) => void;
}

interface NativeMapViewProps {
  ref?: Ref<NativeMapHandle>;
  provider?: string;
  style?: StyleProp<ViewStyle>;
  mapType?: NativeMapViewMapType;
  mapPadding?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  initialRegion?: NativeMapRegion;
  showsBuildings?: boolean;
  showsPointsOfInterests?: boolean;
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  showsCompass?: boolean;
  showsScale?: boolean;
  onMapReady?: () => void;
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
  const [mapType, setMapType] = useState<NativeMapLayerType>('hybrid');

  const nativeMapRef = useRef<NativeMapHandle | null>(null);
  const isNativeMapReadyRef = useRef(false);
  const hasCenteredOnUserRef = useRef(false);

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

  const handleToggleMapType = useCallback(() => {
    setMapType((prev) => (prev === 'hybrid' ? 'standard' : 'hybrid'));
  }, []);

  const resolvedNativeMapType = useMemo<NativeMapViewMapType>(() => {
    if (mapType === 'hybrid') {
      return Platform.OS === 'ios' ? 'hybridFlyover' : 'hybrid';
    }
    return 'standard';
  }, [mapType]);

  const mapLayerA11yState = useMemo(
    () => ({ selected: mapType === 'hybrid' }),
    [mapType]
  );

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

  const nativeInitialRegionRef = useRef<NativeMapRegion>({
    latitude: currentLat,
    longitude: currentLon,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  });

  const animateNativeMapTo = useCallback(
    (latitude: number, longitude: number, duration = 600) => {
      const activeMap = nativeMapRef.current;
      if (
        !activeMap ||
        !isNativeMapReadyRef.current ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return;
      }

      try {
        activeMap.animateToRegion(
          {
            latitude,
            longitude,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          },
          duration
        );
      } catch (error: unknown) {
        console.error('Gagal menggerakkan kamera peta native:', error);
      }
    },
    []
  );

  const handleNativeMapReady = useCallback(() => {
    isNativeMapReadyRef.current = true;
    if (location && !hasCenteredOnUserRef.current) {
      hasCenteredOnUserRef.current = true;
      animateNativeMapTo(
        location.coords.latitude,
        location.coords.longitude,
        500
      );
    }
  }, [animateNativeMapTo, location]);

  useEffect(() => {
    if (isWeb || !location || hasCenteredOnUserRef.current) {
      return;
    }
    if (!isNativeMapReadyRef.current) {
      return;
    }
    hasCenteredOnUserRef.current = true;
    animateNativeMapTo(
      location.coords.latitude,
      location.coords.longitude,
      600
    );
  }, [animateNativeMapTo, location]);

  const handleRecenterNativeMap = useCallback(() => {
    animateNativeMapTo(currentLat, currentLon, 450);
  }, [animateNativeMapTo, currentLat, currentLon]);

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

  const nativeControlsPositionStyle = useMemo<ViewStyle>(
    () => ({
      bottom: Math.max(insets.bottom + (isLandscape ? 14 : 20), isLandscape ? 18 : 30),
      left: horizontalLeftOffset,
    }),
    [horizontalLeftOffset, insets.bottom, isLandscape]
  );

  const nativeOverlayPositionStyle = useMemo<ViewStyle>(
    () => ({
      left: horizontalLeftOffset,
      right: isLandscape ? undefined : horizontalRightOffset,
      width: isLandscape ? Math.min(width * 0.48, 380) : undefined,
      bottom: Math.max(insets.bottom + (isLandscape ? 70 : 88), isLandscape ? 74 : 92),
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

  const isNarrowPortrait = !isWeb && !isLandscape && width < 390;

  const fabButtonStyle = useMemo(
    () => [
      styles.fabButton,
      isCompactLandscape && styles.fabButtonCompact,
      isNarrowPortrait && styles.fabButtonNarrow,
    ],
    [isCompactLandscape, isNarrowPortrait]
  );

  const renderAnimatedFab = () => {
    if (selectedReport || isModalVisible) {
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
        <StatusBar style="dark" />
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
        <StatusBar style="dark" />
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
          userLocation={userCoordinate}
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
  const nativeStatusBarStyle = mapType === 'hybrid' ? 'light' : 'dark';

  return (
    <SafeAreaView
      style={[
        styles.container,
        mapType === 'hybrid' && styles.nativeHybridContainer,
      ]}
      edges={[]}
    >
      <StatusBar style={nativeStatusBarStyle} animated />

      {insets.top > 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.statusBarScrim,
            mapType === 'hybrid'
              ? styles.statusBarScrimDark
              : styles.statusBarScrimLight,
            { height: insets.top },
          ]}
        />
      )}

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
          ref={nativeMapRef}
          provider={nativeMapsModule?.PROVIDER_DEFAULT}
          style={styles.nativeMapFill}
          mapType={resolvedNativeMapType}
          mapPadding={nativeMapPadding}
          initialRegion={nativeInitialRegionRef.current}
          showsBuildings={true}
          showsPointsOfInterests={true}
          showsUserLocation={true}
          showsMyLocationButton={false}
          showsCompass={true}
          showsScale={true}
          onMapReady={handleNativeMapReady}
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

      {!selectedReport && !isModalVisible && (
        <View style={[styles.nativeMapControls, nativeControlsPositionStyle]}>
          <TouchableOpacity
            style={[
              styles.mapLayerToggleButton,
              isCompactLandscape && styles.mapControlButtonCompact,
            ]}
            onPress={handleToggleMapType}
            activeOpacity={0.85}
            hitSlop={DEFAULT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={
              mapType === 'hybrid'
                ? 'Mode peta Satelit aktif, ketuk untuk beralih ke Peta standar'
                : 'Mode peta standar aktif, ketuk untuk beralih ke Satelit'
            }
            accessibilityState={mapLayerA11yState}
          >
            <View
              style={[
                styles.mapLayerIndicator,
                mapType === 'hybrid'
                  ? styles.mapLayerIndicatorSatellite
                  : styles.mapLayerIndicatorStandard,
              ]}
            />
            <Text style={styles.mapLayerToggleText}>
              {mapType === 'hybrid' ? 'Satelit' : 'Peta'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.recenterMapButton,
              isCompactLandscape && styles.mapControlButtonCompact,
            ]}
            onPress={handleRecenterNativeMap}
            activeOpacity={0.85}
            hitSlop={DEFAULT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Pusatkan peta ke lokasi saya saat ini"
          >
            <Text style={styles.recenterMapButtonText}>Lokasi</Text>
          </TouchableOpacity>
        </View>
      )}

      {isDataBusy && !selectedReport && !isModalVisible && (
        <View
          pointerEvents="none"
          style={[styles.nativeLocationSkeleton, nativeOverlayPositionStyle]}
        >
          <ReportCardSkeleton />
        </View>
      )}

      {!isDataBusy && !selectedReport && !isModalVisible && filteredReports.length === 0 && hasActiveFilter && (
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
        userLocation={userCoordinate}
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
  nativeHybridContainer: {
    backgroundColor: '#0f172a',
  },
  nativeMapFill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  statusBarScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9,
  },
  statusBarScrimDark: {
    backgroundColor: 'rgba(6, 78, 59, 0.45)',
  },
  statusBarScrimLight: {
    backgroundColor: 'rgba(248, 250, 252, 0.78)',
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
    borderColor: '#D1FAE5',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    elevation: 4,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  nativeEmptyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  mapFallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#F1F5F9',
  },
  webTopBarWrapper: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
    zIndex: 10,
  },
  webHeaderCard: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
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
    borderColor: '#D1FAE5',
    elevation: 8,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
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
    color: '#065F46',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  toggleBtn: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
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
    fontWeight: '700',
    color: '#047857',
  },
  emptyStateCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptySearchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySearchSub: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 4,
    backgroundColor: '#047857',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  webListItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    minHeight: 62,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  webListItemSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#047857',
  },
  webItemTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  webItemTitle: {
    fontWeight: '600',
    fontSize: 14,
    color: '#0F172A',
  },
  webItemSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    flexShrink: 0,
  },
  severityText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  bgRed: { backgroundColor: '#DC2626' },
  bgOrange: { backgroundColor: '#D97706' },
  bgGreen: { backgroundColor: '#059669' },
  nativeMapControls: {
    position: 'absolute',
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mapLayerToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderWidth: 1.5,
    borderColor: '#047857',
    elevation: 6,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
  },
  mapLayerIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mapLayerIndicatorSatellite: {
    backgroundColor: '#10B981',
  },
  mapLayerIndicatorStandard: {
    backgroundColor: '#047857',
  },
  mapLayerToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  recenterMapButton: {
    height: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderWidth: 1.5,
    borderColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
  },
  recenterMapButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  mapControlButtonCompact: {
    height: 38,
    paddingHorizontal: 11,
  },
  fabContainer: {
    position: 'absolute',
    zIndex: 20,
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#047857',
    borderWidth: 1.5,
    borderColor: '#34D399',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    elevation: 6,
    shadowColor: '#065F46',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  fabButtonCompact: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  fabButtonNarrow: {
    paddingVertical: 11,
    paddingHorizontal: 15,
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
