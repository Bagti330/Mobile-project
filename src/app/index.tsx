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
  FlatList,
  PanResponder,
  useWindowDimensions,
  LayoutAnimation,
  UIManager,
  type ListRenderItem,
  type StyleProp,
  type TextStyle,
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
import { calculateDistanceInKm } from '../utils/haversine';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type NativeMapLayerType = 'hybrid' | 'standard';

type NativeMapViewMapType = 'hybrid' | 'hybridFlyover' | 'standard';

type BottomSheetState = 'collapsed' | 'half' | 'expanded';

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

interface UserCoordinate {
  latitude: number;
  longitude: number;
}

interface ReportListItemProps {
  item: ReportItem;
  isSelected: boolean;
  gpsCoordinate: UserCoordinate | null;
  onSelect: (report: ReportItem) => void;
}

const isWeb = Platform.OS === 'web';
const DEFAULT_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };

const SHEET_SPRING_CONFIG = {
  damping: 22,
  stiffness: 240,
  mass: 0.85,
};

const nativeMapsModule: NativeMapsModule | null = isWeb
  ? null
  : (require('react-native-maps') as NativeMapsModule);

const getSeverityPillTheme = (
  severity: SeverityLevel
): { container: ViewStyle; text: TextStyle } => {
  if (severity === 'Tinggi') {
    return {
      container: styles.severityPillHigh,
      text: styles.severityTextHigh,
    };
  }
  if (severity === 'Sedang') {
    return {
      container: styles.severityPillMedium,
      text: styles.severityTextMedium,
    };
  }
  return {
    container: styles.severityPillLow,
    text: styles.severityTextLow,
  };
};

const formatDistanceLabel = (distanceKm: number): string => {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m dari lokasi Anda`;
  }
  return `${distanceKm.toFixed(2)} km dari lokasi Anda`;
};

const ReportListItem = React.memo(
  ({ item, isSelected, gpsCoordinate, onSelect }: ReportListItemProps) => {
    const handlePress = useCallback(() => {
      onSelect(item);
    }, [item, onSelect]);

    const cardStyle = useMemo(
      () => [styles.reportCard, isSelected && styles.reportCardSelected],
      [isSelected]
    );

    const severityTheme = useMemo(
      () => getSeverityPillTheme(item.severity),
      [item.severity]
    );

    const distanceText = useMemo(() => {
      if (!gpsCoordinate) {
        return null;
      }
      const distanceKm = calculateDistanceInKm(gpsCoordinate, item.coordinate);
      if (!Number.isFinite(distanceKm)) {
        return null;
      }
      return formatDistanceLabel(distanceKm);
    }, [gpsCoordinate, item.coordinate]);

    const accessibilityState = useMemo(
      () => ({ selected: isSelected }),
      [isSelected]
    );

    return (
      <TouchableOpacity
        onPress={handlePress}
        style={cardStyle}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`Laporan ${item.title}, kategori ${item.category}, tingkat bahaya ${item.severity}`}
        accessibilityState={accessibilityState}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.cardBadgeRow}>
            <View style={[styles.severityPill, severityTheme.container]}>
              <Text style={[styles.severityPillText, severityTheme.text]}>
                {item.severity}
              </Text>
            </View>

            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{item.category}</Text>
            </View>
          </View>

          <Text style={styles.cardTimestamp} numberOfLines={1}>
            {item.timestamp}
          </Text>
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.cardDescription} numberOfLines={2}>
            {item.description}
          </Text>
        </View>

        {distanceText && (
          <View style={styles.cardFooter}>
            <View style={styles.distanceDot} />
            <Text style={styles.distanceLabel}>{distanceText}</Text>
          </View>
        )}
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
  const isHorizontalFilterBar = isWeb && width >= 960 && !isLandscape;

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
  const [showCategories, setShowCategories] = useState(true);
  const [mapType, setMapType] = useState<NativeMapLayerType>('hybrid');
  const [sheetState, setSheetState] = useState<BottomSheetState>('half');

  const nativeMapRef = useRef<NativeMapHandle | null>(null);
  const isNativeMapReadyRef = useRef(false);
  const hasCenteredOnUserRef = useRef(false);

  const expandedHeight = useMemo(
    () => Math.max(Math.round(height * 0.82), 340),
    [height]
  );
  const halfHeight = useMemo(
    () => Math.min(Math.max(Math.round(height * 0.48), 220), expandedHeight - 80),
    [expandedHeight, height]
  );
  const collapsedHeight = useMemo(
    () => Math.min(94 + insets.bottom, halfHeight - 60),
    [halfHeight, insets.bottom]
  );

  const halfOffset = useMemo(
    () => Math.max(expandedHeight - halfHeight, 0),
    [expandedHeight, halfHeight]
  );
  const collapsedOffset = useMemo(
    () => Math.max(expandedHeight - collapsedHeight, halfOffset),
    [collapsedHeight, expandedHeight, halfOffset]
  );

  const sheetTranslateY = useSharedValue(halfOffset);
  const sheetCurrentOffsetRef = useRef(halfOffset);
  const dragStartOffsetRef = useRef(halfOffset);
  const sheetStateRef = useRef<BottomSheetState>('half');
  const detentMetricsRef = useRef({ halfOffset, collapsedOffset });
  detentMetricsRef.current = { halfOffset, collapsedOffset };
  sheetStateRef.current = sheetState;

  const fabScale = useSharedValue(1);

  const getOffsetForState = useCallback(
    (target: BottomSheetState): number => {
      if (target === 'expanded') {
        return 0;
      }
      if (target === 'collapsed') {
        return detentMetricsRef.current.collapsedOffset;
      }
      return detentMetricsRef.current.halfOffset;
    },
    []
  );

  const snapToSheetState = useCallback(
    (target: BottomSheetState) => {
      const nextOffset = getOffsetForState(target);
      sheetCurrentOffsetRef.current = nextOffset;
      sheetStateRef.current = target;
      setSheetState(target);
      sheetTranslateY.value = withSpring(nextOffset, SHEET_SPRING_CONFIG);
    },
    [getOffsetForState, sheetTranslateY]
  );

  const handleCycleSheetState = useCallback(() => {
    const current = sheetStateRef.current;
    if (current === 'collapsed') {
      snapToSheetState('half');
      return;
    }
    if (current === 'half') {
      snapToSheetState('expanded');
      return;
    }
    snapToSheetState('collapsed');
  }, [snapToSheetState]);

  useEffect(() => {
    if (isLandscape) {
      return;
    }
    const targetOffset = getOffsetForState(sheetStateRef.current);
    sheetCurrentOffsetRef.current = targetOffset;
    sheetTranslateY.value = targetOffset;
  }, [collapsedOffset, getOffsetForState, halfOffset, isLandscape, sheetTranslateY]);

  useEffect(() => {
    return () => {
      cancelAnimation(fabScale);
      cancelAnimation(sheetTranslateY);
    };
  }, [fabScale, sheetTranslateY]);

  const sheetPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dy) > 5 &&
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
        onPanResponderGrant: () => {
          cancelAnimation(sheetTranslateY);
          dragStartOffsetRef.current = sheetCurrentOffsetRef.current;
        },
        onPanResponderMove: (_, gestureState) => {
          const maxOffset = detentMetricsRef.current.collapsedOffset;
          const clampedY = Math.min(
            Math.max(dragStartOffsetRef.current + gestureState.dy, 0),
            maxOffset
          );
          sheetCurrentOffsetRef.current = clampedY;
          sheetTranslateY.value = clampedY;
        },
        onPanResponderRelease: (_, gestureState) => {
          const { halfOffset: currentHalf, collapsedOffset: currentCollapsed } =
            detentMetricsRef.current;
          const releaseY = Math.min(
            Math.max(dragStartOffsetRef.current + gestureState.dy, 0),
            currentCollapsed
          );

          if (gestureState.vy < -0.45) {
            if (releaseY > currentHalf) {
              snapToSheetState('half');
            } else {
              snapToSheetState('expanded');
            }
            return;
          }

          if (gestureState.vy > 0.45) {
            if (releaseY < currentHalf) {
              snapToSheetState('half');
            } else {
              snapToSheetState('collapsed');
            }
            return;
          }

          const distExpanded = Math.abs(releaseY);
          const distHalf = Math.abs(releaseY - currentHalf);
          const distCollapsed = Math.abs(releaseY - currentCollapsed);

          if (distExpanded <= distHalf && distExpanded <= distCollapsed) {
            snapToSheetState('expanded');
          } else if (distHalf <= distCollapsed) {
            snapToSheetState('half');
          } else {
            snapToSheetState('collapsed');
          }
        },
        onPanResponderTerminate: () => {
          snapToSheetState(sheetStateRef.current);
        },
      }),
    [sheetTranslateY, snapToSheetState]
  );

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetTranslateY.value }],
  }));

  const controlsFadeThreshold = Math.max(halfOffset * 0.55, 40);

  const portraitControlsAnimatedStyle = useAnimatedStyle(() => {
    const progress = Math.min(
      Math.max(sheetTranslateY.value / controlsFadeThreshold, 0),
      1
    );
    return {
      opacity: progress,
      transform: [{ translateY: sheetTranslateY.value }],
    };
  }, [controlsFadeThreshold]);

  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const handleFabPressIn = useCallback(() => {
    fabScale.value = withSpring(0.93, {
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

  const handleToggleCategories = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowCategories((prev) => !prev);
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

  const currentLat = location ? location.coords.latitude : -7.96662;
  const currentLon = location ? location.coords.longitude : 112.63263;

  const userCoordinate = useMemo<UserCoordinate>(
    () => ({
      latitude: currentLat,
      longitude: currentLon,
    }),
    [currentLat, currentLon]
  );

  const activeGpsCoordinate = useMemo<UserCoordinate | null>(() => {
    if (!location) {
      return null;
    }
    const { latitude, longitude } = location.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }
    return { latitude, longitude };
  }, [location]);

  const nativeInitialRegionRef = useRef<NativeMapRegion>({
    latitude: currentLat,
    longitude: currentLon,
    latitudeDelta: 0.015,
    longitudeDelta: 0.015,
  });

  const animateNativeMapTo = useCallback(
    (latitude: number, longitude: number, duration = 550) => {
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

  const handleSelectReport = useCallback(
    (item: ReportItem) => {
      setSelectedReport(item);
      if (!isLandscape && sheetStateRef.current === 'expanded') {
        snapToSheetState('half');
      }
      if (!isWeb) {
        animateNativeMapTo(
          item.coordinate.latitude,
          item.coordinate.longitude,
          500
        );
      }
    },
    [animateNativeMapTo, isLandscape, setSelectedReport, snapToSheetState]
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

  const landscapeMapPaneStyle = useMemo<ViewStyle>(
    () => ({
      width: Math.round(width * 0.5),
      height: '100%',
    }),
    [width]
  );

  const floatingSearchStyle = useMemo<ViewStyle>(
    () => ({
      top: Math.max(insets.top + 8, 12),
      left: Math.max(insets.left + 12, 14),
      right: isLandscape ? 28 : Math.max(insets.right + 12, 14),
      paddingVertical: 10,
      paddingHorizontal: 12,
    }),
    [insets.left, insets.right, insets.top, isLandscape]
  );

  const nativeMapPadding = useMemo(() => {
    const portraitBottomPad =
      sheetState === 'collapsed'
        ? collapsedHeight + 56
        : sheetState === 'expanded'
          ? 24
          : halfHeight + 52;
    return {
      top: insets.top + (showCategories ? 104 : 60),
      right: isLandscape ? 32 : 14,
      bottom: isLandscape ? Math.max(insets.bottom + 54, 58) : portraitBottomPad,
      left: Math.max(insets.left + 12, 14),
    };
  }, [
    collapsedHeight,
    halfHeight,
    insets.bottom,
    insets.left,
    insets.top,
    isLandscape,
    sheetState,
    showCategories,
  ]);

  const portraitControlsPositionStyle = useMemo<ViewStyle>(
    () => ({
      bottom: expandedHeight + 12,
      left: Math.max(insets.left + 14, 16),
      right: Math.max(insets.right + 14, 16),
    }),
    [expandedHeight, insets.left, insets.right]
  );

  const landscapeControlsPositionStyle = useMemo<ViewStyle>(
    () => ({
      bottom: Math.max(insets.bottom + 14, 16),
      left: Math.max(insets.left + 14, 16),
      right: 32,
    }),
    [insets.bottom, insets.left]
  );

  const portraitSheetSizeStyle = useMemo<ViewStyle>(
    () => ({
      height: expandedHeight,
    }),
    [expandedHeight]
  );

  const sheetHeaderPaddingStyle = useMemo<ViewStyle>(
    () => ({
      paddingTop: isLandscape ? Math.max(insets.top + 12, 16) : 10,
      paddingLeft: isLandscape ? 20 : Math.max(insets.left + 18, 18),
      paddingRight: Math.max(insets.right + 18, 18),
    }),
    [insets.left, insets.right, insets.top, isLandscape]
  );

  const portraitHeaderRowStyle = useMemo<ViewStyle>(
    () => ({
      paddingRight: !isLandscape && sheetState === 'collapsed' ? 156 : 0,
    }),
    [isLandscape, sheetState]
  );

  const listContentContainerStyle = useMemo<ViewStyle>(() => {
    const portraitExtraPadding =
      !isLandscape && sheetState === 'half'
        ? Math.max(expandedHeight - halfHeight + insets.bottom + 96, 120)
        : Math.max(insets.bottom + 92, 100);
    return {
      paddingLeft: isLandscape ? 16 : Math.max(insets.left + 16, 16),
      paddingRight: Math.max(insets.right + 16, 16),
      paddingTop: 4,
      paddingBottom: portraitExtraPadding,
      gap: 10,
    };
  }, [
    expandedHeight,
    halfHeight,
    insets.bottom,
    insets.left,
    insets.right,
    isLandscape,
    sheetState,
  ]);

  const fabPositionStyle = useMemo<ViewStyle>(
    () => ({
      bottom: Math.max(insets.bottom + 16, 20),
      right: Math.max(insets.right + 16, 18),
    }),
    [insets.bottom, insets.right]
  );

  const sheetHeaderA11yLabel = useMemo(() => {
    if (sheetState === 'collapsed') {
      return 'Panel Laporan Warga terlipat, seret atau ketuk untuk membuka separuh layar';
    }
    if (sheetState === 'half') {
      return 'Panel Laporan Warga separuh layar, seret atau ketuk untuk memperluas';
    }
    return 'Panel Laporan Warga penuh, seret atau ketuk untuk melipat ke peta penuh';
  }, [sheetState]);

  const keyExtractor = useCallback((item: ReportItem) => item.id, []);

  const renderReportCard: ListRenderItem<ReportItem> = useCallback(
    ({ item }) => (
      <ReportListItem
        item={item}
        isSelected={selectedReport?.id === item.id}
        gpsCoordinate={activeGpsCoordinate}
        onSelect={handleSelectReport}
      />
    ),
    [activeGpsCoordinate, handleSelectReport, selectedReport?.id]
  );

  const renderListHeader = useCallback(() => {
    if (isSearching) {
      return (
        <View style={styles.searchSkeletonGroup}>
          <SkeletonBox width="42%" height={12} borderRadius={6} />
          <ReportCardSkeleton />
          <ReportCardSkeleton />
        </View>
      );
    }

    if (
      isSyncing ||
      isLoadingLocation ||
      isStreamConnecting ||
      isLoadingCloudReports
    ) {
      return <ReportCardSkeleton style={styles.inlineSkeletonGap} />;
    }

    return null;
  }, [
    isLoadingCloudReports,
    isLoadingLocation,
    isSearching,
    isStreamConnecting,
    isSyncing,
  ]);

  const renderListEmpty = useCallback(() => {
    if (isSearching) {
      return null;
    }

    return (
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
    );
  }, [handleResetFilters, hasActiveFilter, isSearching]);

  const renderMapControlsButtons = () => (
    <>
      <TouchableOpacity
        style={styles.mapControlPill}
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
        <Text style={styles.mapControlText}>
          {mapType === 'hybrid' ? 'Satelit' : 'Peta'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.mapControlPill}
        onPress={handleRecenterNativeMap}
        activeOpacity={0.85}
        hitSlop={DEFAULT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Pusatkan peta ke lokasi saya saat ini"
      >
        <Text style={styles.mapControlText}>Lokasi</Text>
      </TouchableOpacity>
    </>
  );

  const renderMapSurface = () => {
    const NativeMapView = nativeMapsModule?.default;

    if (isWeb) {
      return (
        <WebMapView
          reports={filteredReports}
          selectedReport={selectedReport}
          userLocation={userCoordinate}
          onSelectReport={handleSelectReport}
          onClearSelection={handleCloseDetail}
          showOverlayPanel={false}
        />
      );
    }

    if (NativeMapView) {
      return (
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
      );
    }

    return (
      <View style={styles.mapFallbackContainer}>
        <Text style={styles.emptySearchTitle}>Peta tidak tersedia</Text>
        <Text style={styles.emptySearchSub}>
          Modul peta perangkat tidak dapat dimuat saat ini.
        </Text>
      </View>
    );
  };

  const renderAnimatedFab = () => {
    if (selectedReport || isModalVisible) {
      return null;
    }

    return (
      <Animated.View
        style={[styles.fabContainer, fabPositionStyle, fabAnimatedStyle]}
      >
        <Pressable
          style={[styles.fabButton, isCompactLandscape && styles.fabButtonCompact]}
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

  const statusBarStyle = isWeb ? 'dark' : mapType === 'hybrid' ? 'light' : 'dark';

  if (isLandscape) {
    return (
      <SafeAreaView
        style={[styles.container, styles.splitLandscapeRoot]}
        edges={isWeb ? ['top', 'left', 'right'] : []}
      >
        <StatusBar style={statusBarStyle} animated />

        <View style={[styles.mapPane, landscapeMapPaneStyle]}>
          {!isWeb && insets.top > 0 && (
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

          {renderMapSurface()}

          <View style={[styles.floatingSearchCard, floatingSearchStyle]}>
            <SearchFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              showCategories={showCategories}
              onToggleCategories={handleToggleCategories}
            />
          </View>

          {!isWeb && !isModalVisible && (
            <View style={[styles.mapControlsBar, landscapeControlsPositionStyle]}>
              {renderMapControlsButtons()}
            </View>
          )}
        </View>

        <View style={styles.sheetOuterLandscape}>
          <View style={styles.sheetInnerLandscape}>
            <View style={[styles.sheetHeaderArea, sheetHeaderPaddingStyle]}>
              <View style={styles.sheetHeaderRow}>
                <View style={styles.sheetTitleGroup}>
                  <Text style={styles.sheetTitle}>Laporan Warga</Text>
                  {isDataBusy && !isSearching && (
                    <Text style={styles.sheetSyncSubtitle}>Memperbarui data...</Text>
                  )}
                </View>

                <View style={styles.reportCountPill}>
                  <Text style={styles.reportCountText}>
                    {filteredReports.length} Laporan
                  </Text>
                </View>
              </View>

              <StatusBanner permissionError={errorMsg} dataError={searchError} />
            </View>

            <FlatList
              data={isSearching ? [] : filteredReports}
              keyExtractor={keyExtractor}
              renderItem={renderReportCard}
              ListHeaderComponent={renderListHeader}
              ListEmptyComponent={renderListEmpty}
              contentContainerStyle={listContentContainerStyle}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              removeClippedSubviews={Platform.OS === 'android'}
              initialNumToRender={8}
              maxToRenderPerBatch={8}
              windowSize={7}
            />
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

  return (
    <SafeAreaView
      style={styles.container}
      edges={isWeb ? ['top', 'left', 'right'] : []}
    >
      <StatusBar style={statusBarStyle} animated />

      <View style={[StyleSheet.absoluteFill, styles.portraitFullMapLayer]}>
        {renderMapSurface()}
      </View>

      {!isWeb && insets.top > 0 && (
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

      <View style={[styles.floatingSearchCard, floatingSearchStyle]}>
        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          horizontal={isHorizontalFilterBar}
          showCategories={showCategories}
          onToggleCategories={handleToggleCategories}
        />
      </View>

      {!isWeb && !isModalVisible && (
        <Animated.View
          pointerEvents={sheetState === 'expanded' ? 'none' : 'box-none'}
          style={[
            styles.mapControlsBar,
            portraitControlsPositionStyle,
            portraitControlsAnimatedStyle,
          ]}
        >
          {renderMapControlsButtons()}
        </Animated.View>
      )}

      <Animated.View
        style={[
          styles.portraitSheetOuter,
          portraitSheetSizeStyle,
          sheetAnimatedStyle,
        ]}
      >
        <View style={styles.portraitSheetInner}>
          <View
            {...sheetPanResponder.panHandlers}
            style={[styles.sheetHeaderArea, sheetHeaderPaddingStyle]}
          >
            <Pressable
              onPress={handleCycleSheetState}
              hitSlop={DEFAULT_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={sheetHeaderA11yLabel}
            >
              <View style={styles.sheetHandlePill} />

              <View style={[styles.sheetHeaderRow, portraitHeaderRowStyle]}>
                <View style={styles.sheetTitleInlineGroup}>
                  <Text style={styles.sheetTitle}>Laporan Warga</Text>
                  <View style={styles.reportCountPill}>
                    <Text style={styles.reportCountText}>
                      {filteredReports.length} Laporan
                    </Text>
                  </View>
                </View>

                {isDataBusy && !isSearching && sheetState !== 'collapsed' && (
                  <Text style={styles.sheetSyncSubtitle}>Memperbarui...</Text>
                )}
              </View>
            </Pressable>

            {sheetState !== 'collapsed' && (
              <StatusBanner permissionError={errorMsg} dataError={searchError} />
            )}
          </View>

          <FlatList
            data={isSearching ? [] : filteredReports}
            keyExtractor={keyExtractor}
            renderItem={renderReportCard}
            ListHeaderComponent={renderListHeader}
            ListEmptyComponent={renderListEmpty}
            contentContainerStyle={listContentContainerStyle}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={sheetState !== 'collapsed'}
            removeClippedSubviews={Platform.OS === 'android'}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={7}
          />
        </View>
      </Animated.View>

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
    backgroundColor: '#F6F8F7',
  },
  splitLandscapeRoot: {
    flexDirection: 'row',
  },
  portraitFullMapLayer: {
    backgroundColor: '#E8EEEB',
  },
  mapPane: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E8EEEB',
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
    backgroundColor: 'rgba(30, 41, 37, 0.34)',
  },
  statusBarScrimLight: {
    backgroundColor: 'rgba(246, 248, 247, 0.72)',
  },
  floatingSearchCard: {
    position: 'absolute',
    zIndex: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  mapControlsBar: {
    position: 'absolute',
    zIndex: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mapControlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  mapLayerIndicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  mapLayerIndicatorSatellite: {
    backgroundColor: '#2F6F5E',
  },
  mapLayerIndicatorStandard: {
    backgroundColor: '#85948E',
  },
  mapControlText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#235347',
  },
  portraitSheetOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 15,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: '#F6F8F7',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  portraitSheetInner: {
    flex: 1,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: 'hidden',
    backgroundColor: '#F6F8F7',
  },
  sheetOuterLandscape: {
    flex: 1,
    marginLeft: -24,
    zIndex: 15,
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
    backgroundColor: '#F6F8F7',
    shadowColor: '#0F172A',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
  sheetInnerLandscape: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#F6F8F7',
  },
  sheetHeaderArea: {
    backgroundColor: '#F6F8F7',
    paddingBottom: 12,
  },
  sheetHandlePill: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5D1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sheetTitleGroup: {
    flex: 1,
  },
  sheetTitleInlineGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flexShrink: 1,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E2925',
    letterSpacing: -0.2,
  },
  sheetSyncSubtitle: {
    fontSize: 11,
    color: '#64746F',
    marginTop: 2,
  },
  reportCountPill: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  reportCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  reportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  reportCardSelected: {
    borderColor: '#2F6F5E',
    backgroundColor: '#FAFDFB',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  severityPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  severityPillHigh: {
    backgroundColor: '#FDF2F2',
    borderColor: '#F4D0D0',
  },
  severityPillMedium: {
    backgroundColor: '#FEF8EE',
    borderColor: '#F4DFC1',
  },
  severityPillLow: {
    backgroundColor: '#EFF6F3',
    borderColor: '#CFE2DA',
  },
  severityPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  severityTextHigh: {
    color: '#C94A4A',
  },
  severityTextMedium: {
    color: '#C9822B',
  },
  severityTextLow: {
    color: '#3B7A66',
  },
  categoryPill: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2F6F5E',
  },
  cardTimestamp: {
    fontSize: 11,
    color: '#85948E',
    flexShrink: 0,
  },
  cardBody: {
    gap: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E2925',
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: '#64746F',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  distanceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#2F6F5E',
  },
  distanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#235347',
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
  mapFallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#EFF4F2',
  },
  emptyStateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptySearchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E2925',
    textAlign: 'center',
  },
  emptySearchSub: {
    fontSize: 12,
    color: '#64746F',
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: '#2F6F5E',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  fabContainer: {
    position: 'absolute',
    zIndex: 22,
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2F6F5E',
    borderWidth: 1,
    borderColor: '#235347',
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 999,
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
  },
  fabButtonCompact: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  fabIcon: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginRight: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
