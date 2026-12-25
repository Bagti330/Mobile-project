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
  AppState,
  StyleSheet,
  View,
  Text,
  Image,
  Platform,
  Pressable,
  TouchableOpacity,
  FlatList,
  PanResponder,
  useWindowDimensions,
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
import { AuthModal } from '../components/AuthModal';
import { AccountModal } from '../components/AccountModal';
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
import { getAccountInitials } from '../services/authService';
import {
  fetchInitialReports,
  subscribeToReportStream,
  syncReportToServer,
  type ReportStreamStatus,
} from '../services/reportSync';
import { calculateDistanceInKm } from '../utils/haversine';
import { formatCompactIndonesianDateTime } from '../utils/formatDateTime';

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
  onRegionChange?: (region: NativeMapRegion) => void;
  onRegionChangeComplete?: (region: NativeMapRegion) => void;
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
): { container: ViewStyle; dot: ViewStyle; text: TextStyle } => {
  if (severity === 'Tinggi') {
    return {
      container: styles.severityPillHigh,
      dot: styles.severityDotHigh,
      text: styles.severityTextHigh,
    };
  }
  if (severity === 'Sedang') {
    return {
      container: styles.severityPillMedium,
      dot: styles.severityDotMedium,
      text: styles.severityTextMedium,
    };
  }
  return {
    container: styles.severityPillLow,
    dot: styles.severityDotLow,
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

    const formattedTimestamp = useMemo(
      () => formatCompactIndonesianDateTime(item.createdAt ?? item.timestamp),
      [item.createdAt, item.timestamp]
    );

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
              <View style={[styles.severityPillDot, severityTheme.dot]} />
              <Text style={[styles.severityPillText, severityTheme.text]}>
                {item.severity}
              </Text>
            </View>

            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{item.category}</Text>
            </View>
          </View>

          <Text style={styles.cardTimestamp} numberOfLines={1}>
            {formattedTimestamp}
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

  const reports = useReportStore((state) => state.reports);
  const selectedReport = useReportStore((state) => state.selectedReport);
  const setSelectedReport = useReportStore((state) => state.setSelectedReport);
  const addReport = useReportStore((state) => state.addReport);

  const hydrateAuth = useAuthStore((state) => state.hydrateAuth);
  const saveCredentials = useAuthStore((state) => state.saveCredentials);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const authNik = useAuthStore((state) => state.nik);
  const authReporterName = useAuthStore((state) => state.reporterName);
  const authAvatarUri = useAuthStore((state) => state.avatarUri);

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
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedCoordinate, setPickedCoordinate] = useState<UserCoordinate | null>(null);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [isAccountModalVisible, setIsAccountModalVisible] = useState(false);
  const [pendingOpenReport, setPendingOpenReport] = useState(false);
  const [authReasonMessage, setAuthReasonMessage] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [isLoadingCloudReports, setIsLoadingCloudReports] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | 'Semua'>('Semua');
  const [streamStatus, setStreamStatus] = useState<ReportStreamStatus>('idle');
  const [mapType, setMapType] = useState<NativeMapLayerType>('hybrid');
  const [webRecenterNonce, setWebRecenterNonce] = useState(0);
  const [webRecenterTarget, setWebRecenterTarget] = useState<UserCoordinate | null>(null);
  const [sheetState, setSheetState] = useState<BottomSheetState>('half');

  const nativeMapRef = useRef<NativeMapHandle | null>(null);
  const isNativeMapReadyRef = useRef(false);
  const hasCenteredOnUserRef = useRef(false);
  const lastMapCenterRef = useRef<UserCoordinate | null>(null);
  const isPickingLocationRef = useRef(false);
  const isRepickingFromModalRef = useRef(false);
  const previousPickedCoordinateRef = useRef<UserCoordinate | null>(null);
  isPickingLocationRef.current = isPickingLocation;

  const expandedHeight = useMemo(
    () => Math.max(Math.round(height * 0.82), 360),
    [height]
  );
  const halfHeight = useMemo(
    () => Math.min(Math.max(Math.round(height * 0.5), 240), expandedHeight - 80),
    [expandedHeight, height]
  );
  const collapsedHeight = useMemo(
    () => Math.min(82 + insets.bottom, halfHeight - 60),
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

  const createButtonScale = useSharedValue(1);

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

  const handleSearchFocus = useCallback(() => {
    if (!isLandscape && sheetStateRef.current !== 'expanded') {
      snapToSheetState('expanded');
    }
  }, [isLandscape, snapToSheetState]);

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
      cancelAnimation(createButtonScale);
      cancelAnimation(sheetTranslateY);
    };
  }, [createButtonScale, sheetTranslateY]);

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

  const sheetBodyAnimatedStyle = useAnimatedStyle(() => {
    const distanceFromCollapsed = collapsedOffset - sheetTranslateY.value;
    const progress = Math.min(Math.max(distanceFromCollapsed / 48, 0), 1);
    return {
      opacity: progress,
    };
  }, [collapsedOffset]);

  const createButtonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: createButtonScale.value }],
  }));

  const handleCreatePressIn = useCallback(() => {
    createButtonScale.value = withSpring(0.93, {
      damping: 15,
      stiffness: 320,
      mass: 0.6,
    });
  }, [createButtonScale]);

  const handleCreatePressOut = useCallback(() => {
    createButtonScale.value = withSpring(1, {
      damping: 14,
      stiffness: 260,
      mass: 0.6,
    });
  }, [createButtonScale]);

  const hasVerifiedAccount = Boolean(
    isAuthenticated && authNik && /^\d{16}$/.test(authNik)
  );

  const accountInitials = useMemo(
    () => getAccountInitials(authReporterName),
    [authReporterName]
  );

  const handleCloseModal = useCallback(() => {
    setIsModalVisible(false);
  }, []);

  const handlePressAccountAvatar = useCallback(() => {
    if (hasVerifiedAccount) {
      setIsAccountModalVisible(true);
      return;
    }
    setPendingOpenReport(false);
    setAuthReasonMessage(null);
    setIsAuthModalVisible(true);
  }, [hasVerifiedAccount]);

  const handleCloseAuthModal = useCallback(() => {
    setIsAuthModalVisible(false);
    setPendingOpenReport(false);
    setAuthReasonMessage(null);
  }, []);

  const handleCloseAccountModal = useCallback(() => {
    setIsAccountModalVisible(false);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('Semua');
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

  const enterLocationPicker = useCallback(
    (initialCoord: UserCoordinate, fromModal: boolean) => {
      isRepickingFromModalRef.current = fromModal;
      previousPickedCoordinateRef.current = fromModal ? pickedCoordinate : null;
      setSelectedReport(null);
      setPickedCoordinate(initialCoord);
      setIsPickingLocation(true);

      if (isWeb) {
        if (fromModal || !lastMapCenterRef.current) {
          setWebRecenterTarget(initialCoord);
          setWebRecenterNonce((prev) => prev + 1);
        }
        return;
      }

      animateNativeMapTo(initialCoord.latitude, initialCoord.longitude, 350);
    },
    [animateNativeMapTo, pickedCoordinate, setSelectedReport]
  );

  const handleOpenModal = useCallback(() => {
    const { isAuthenticated: loggedIn, nik: storedNik } = useAuthStore.getState();
    if (!loggedIn || !storedNik || !/^\d{16}$/.test(storedNik)) {
      setPendingOpenReport(true);
      setAuthReasonMessage(
        'Masuk atau daftar akun terlebih dahulu untuk mengirim laporan'
      );
      setIsAuthModalVisible(true);
      return;
    }
    const startCoord = lastMapCenterRef.current ?? userCoordinate;
    enterLocationPicker(startCoord, false);
  }, [enterLocationPicker, userCoordinate]);

  const handleAuthSuccess = useCallback(() => {
    setIsAuthModalVisible(false);
    setAuthReasonMessage(null);
    if (pendingOpenReport) {
      setPendingOpenReport(false);
      const startCoord = lastMapCenterRef.current ?? userCoordinate;
      enterLocationPicker(startCoord, false);
    }
  }, [enterLocationPicker, pendingOpenReport, userCoordinate]);

  const handleChangeLocationFromModal = useCallback(() => {
    setIsModalVisible(false);
    const startCoord =
      pickedCoordinate ?? lastMapCenterRef.current ?? userCoordinate;
    enterLocationPicker(startCoord, true);
  }, [enterLocationPicker, pickedCoordinate, userCoordinate]);

  const handleCancelLocationPicker = useCallback(() => {
    setIsPickingLocation(false);
    if (isRepickingFromModalRef.current) {
      isRepickingFromModalRef.current = false;
      setPickedCoordinate(previousPickedCoordinateRef.current);
      previousPickedCoordinateRef.current = null;
      setIsModalVisible(true);
      return;
    }
    setPickedCoordinate(null);
  }, []);

  const handleConfirmPickedLocation = useCallback(() => {
    const confirmedCoord =
      pickedCoordinate ?? lastMapCenterRef.current ?? userCoordinate;
    setPickedCoordinate(confirmedCoord);
    isRepickingFromModalRef.current = false;
    previousPickedCoordinateRef.current = null;
    setIsPickingLocation(false);
    setIsModalVisible(true);
  }, [pickedCoordinate, userCoordinate]);

  const handlePickerResetToGps = useCallback(() => {
    const gpsTarget: UserCoordinate = {
      latitude: currentLat,
      longitude: currentLon,
    };
    lastMapCenterRef.current = gpsTarget;
    setPickedCoordinate(gpsTarget);
    if (isWeb) {
      setWebRecenterTarget(gpsTarget);
      setWebRecenterNonce((prev) => prev + 1);
      return;
    }
    animateNativeMapTo(gpsTarget.latitude, gpsTarget.longitude, 400);
  }, [animateNativeMapTo, currentLat, currentLon]);

  const handleNativeRegionChange = useCallback((region: NativeMapRegion) => {
    if (
      !isPickingLocationRef.current ||
      !Number.isFinite(region.latitude) ||
      !Number.isFinite(region.longitude)
    ) {
      return;
    }
    setPickedCoordinate((prev) => {
      if (
        prev &&
        Math.abs(prev.latitude - region.latitude) < 0.000001 &&
        Math.abs(prev.longitude - region.longitude) < 0.000001
      ) {
        return prev;
      }
      return {
        latitude: region.latitude,
        longitude: region.longitude,
      };
    });
  }, []);

  const handleNativeRegionChangeComplete = useCallback(
    (region: NativeMapRegion) => {
      if (
        !Number.isFinite(region.latitude) ||
        !Number.isFinite(region.longitude)
      ) {
        return;
      }
      const nextCenter: UserCoordinate = {
        latitude: region.latitude,
        longitude: region.longitude,
      };
      lastMapCenterRef.current = nextCenter;
      if (isPickingLocationRef.current) {
        setPickedCoordinate(nextCenter);
      }
    },
    []
  );

  const handleWebCenterChange = useCallback((coord: UserCoordinate) => {
    if (!Number.isFinite(coord.latitude) || !Number.isFinite(coord.longitude)) {
      return;
    }
    lastMapCenterRef.current = coord;
    if (isPickingLocationRef.current) {
      setPickedCoordinate(coord);
    }
  }, []);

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

  const handleRecenterMap = useCallback(() => {
    if (isWeb) {
      setWebRecenterTarget(userCoordinate);
      setWebRecenterNonce((prev) => prev + 1);
      return;
    }
    animateNativeMapTo(currentLat, currentLon, 450);
  }, [animateNativeMapTo, currentLat, currentLon, userCoordinate]);

  const handleSelectReport = useCallback(
    (item: ReportItem) => {
      if (isPickingLocationRef.current) {
        return;
      }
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

  useEffect(() => {
    if (isWeb) {
      return;
    }

    let isActive = true;
    let previousState: string | null | undefined = AppState.currentState;

    const subscription = AppState.addEventListener('change', (nextState) => {
      const resumedFromBackground =
        (previousState === 'background' || previousState === 'inactive') &&
        nextState === 'active';
      previousState = nextState;

      if (!resumedFromBackground) {
        return;
      }

      void fetchInitialReports()
        .then((remoteReports) => {
          if (!isActive || remoteReports.length === 0) {
            return;
          }
          for (let index = remoteReports.length - 1; index >= 0; index -= 1) {
            addReport(remoteReports[index]);
          }
        })
        .catch((error: unknown) => {
          console.warn('Sinkronisasi ulang laporan saat resume gagal:', error);
        });
    });

    return () => {
      isActive = false;
      subscription.remove();
    };
  }, [addReport]);

  useEffect(
    () =>
      subscribeToReportStream(
        (report) => addReport(report),
        (error) => console.warn('Stream laporan real-time:', error.message),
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
      photoUri?: string,
      createdAt?: string
    ) => {
      const { token, reporterName } = useAuthStore.getState();

      await saveCredentials({
        nik,
        token: token ?? 'local-session-token',
        reporterName: reporterName ?? 'Pelapor Warga',
      });

      const submittedAtIso = createdAt ?? new Date().toISOString();
      const targetCoordinate = pickedCoordinate ?? {
        latitude: currentLat,
        longitude: currentLon,
      };

      const newReport: ReportItem = {
        id: Date.now().toString(),
        title,
        category,
        severity,
        description,
        timestamp: formatCompactIndonesianDateTime(submittedAtIso),
        createdAt: submittedAtIso,
        reporterNik: nik,
        photoUri,
        coordinate: {
          latitude: targetCoordinate.latitude,
          longitude: targetCoordinate.longitude,
        },
      };

      addReport(newReport);
      setPickedCoordinate(null);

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
      pickedCoordinate,
      currentLat,
      currentLon,
      addReport,
      enqueueOfflineReport,
    ]
  );

  const landscapeMapPaneStyle = useMemo<ViewStyle>(
    () => ({
      width: isPickingLocation ? '100%' : Math.round(width * 0.5),
      height: '100%',
    }),
    [isPickingLocation, width]
  );

  const nativeMapPadding = useMemo(() => {
    if (isPickingLocation) {
      return {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      };
    }
    const portraitBottomPad =
      sheetState === 'collapsed'
        ? collapsedHeight + 56
        : sheetState === 'expanded'
          ? 24
          : halfHeight + 52;
    return {
      top: insets.top + 12,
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
    isPickingLocation,
    sheetState,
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

  const sheetHorizontalPaddingStyle = useMemo<ViewStyle>(
    () => ({
      paddingLeft: isLandscape ? 18 : Math.max(insets.left + 16, 16),
      paddingRight: Math.max(insets.right + 16, 16),
    }),
    [insets.left, insets.right, isLandscape]
  );

  const sheetHeaderTopPaddingStyle = useMemo<ViewStyle>(
    () => ({
      paddingTop: isLandscape ? Math.max(insets.top + 12, 16) : 10,
      paddingBottom: !isLandscape && sheetState === 'collapsed'
        ? Math.max(insets.bottom + 12, 16)
        : 10,
    }),
    [insets.bottom, insets.top, isLandscape, sheetState]
  );

  const listContentContainerStyle = useMemo<ViewStyle>(() => {
    const portraitExtraPadding =
      !isLandscape && sheetState === 'half'
        ? Math.max(expandedHeight - halfHeight + insets.bottom + 28, 84)
        : Math.max(insets.bottom + 28, 36);
    return {
      paddingLeft: isLandscape ? 18 : Math.max(insets.left + 16, 16),
      paddingRight: Math.max(insets.right + 16, 16),
      paddingTop: 6,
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

  const avatarButtonPositionStyle = useMemo<ViewStyle>(
    () => ({
      top: Math.max(insets.top + 10, 14),
      right: isLandscape ? 32 : Math.max(insets.right + 14, 16),
    }),
    [insets.right, insets.top, isLandscape]
  );

  const pickerLayerButtonPositionStyle = useMemo<ViewStyle>(
    () => ({
      top: Math.max(insets.top + 10, 14),
      right: Math.max(insets.right + 14, 16),
    }),
    [insets.right, insets.top]
  );

  const pickerCardWrapperStyle = useMemo<ViewStyle>(
    () => ({
      bottom: Math.max(insets.bottom + 14, 18),
      paddingLeft: Math.max(insets.left + 14, 16),
      paddingRight: Math.max(insets.right + 14, 16),
    }),
    [insets.bottom, insets.left, insets.right]
  );

  const activePickedCoordinate = pickedCoordinate ?? userCoordinate;

  const formattedPickedCoordinate = useMemo(
    () =>
      `${activePickedCoordinate.latitude.toFixed(6)}, ${activePickedCoordinate.longitude.toFixed(6)}`,
    [activePickedCoordinate.latitude, activePickedCoordinate.longitude]
  );

  const anyModalVisible =
    isModalVisible || isAuthModalVisible || isAccountModalVisible;

  const renderAccountAvatarButton = () => {
    if (anyModalVisible || isPickingLocation) {
      return null;
    }

    return (
      <TouchableOpacity
        style={[
          styles.avatarFloatingButton,
          hasVerifiedAccount && styles.avatarFloatingButtonActive,
          avatarButtonPositionStyle,
        ]}
        onPress={handlePressAccountAvatar}
        activeOpacity={0.85}
        hitSlop={DEFAULT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={
          hasVerifiedAccount
            ? `Buka profil akun ${authReporterName ?? 'pelapor'}`
            : 'Masuk atau daftar akun pelapor'
        }
      >
        {hasVerifiedAccount && authAvatarUri ? (
          <Image
            source={{ uri: authAvatarUri }}
            style={styles.avatarFloatingImage}
            accessibilityLabel="Foto profil akun"
          />
        ) : hasVerifiedAccount ? (
          <Text style={styles.avatarFloatingInitials}>{accountInitials}</Text>
        ) : (
          <View style={styles.guestIconWrapper}>
            <View style={styles.guestIconHead} />
            <View style={styles.guestIconBody} />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderCreateReportButton = () => (
    <Animated.View style={[styles.headerCreateContainer, createButtonAnimatedStyle]}>
      <Pressable
        style={styles.headerCreateButton}
        onPress={handleOpenModal}
        onPressIn={handleCreatePressIn}
        onPressOut={handleCreatePressOut}
        hitSlop={DEFAULT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Buat laporan baru"
        accessibilityHint="Membuka formulir untuk mengirim laporan warga baru"
      >
        <Text style={styles.headerCreateIcon}>+</Text>
        <Text style={styles.headerCreateText}>Buat Laporan</Text>
      </Pressable>
    </Animated.View>
  );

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
        onPress={handleRecenterMap}
        activeOpacity={0.85}
        hitSlop={DEFAULT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Pusatkan peta ke lokasi saya saat ini"
      >
        <Text style={styles.mapControlText}>Lokasi</Text>
      </TouchableOpacity>
    </>
  );

  const renderLocationPickerOverlays = () => {
    if (!isPickingLocation || anyModalVisible) {
      return null;
    }

    return (
      <>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.pickerPinOverlay]}
        >
          <View style={styles.pickerPinAnchor}>
            <View style={styles.pickerPinAssembly}>
              <View style={styles.pickerPinHead}>
                <View style={styles.pickerPinInnerDot} />
              </View>
              <View style={styles.pickerPinStem} />
            </View>
            <View style={styles.pickerPinTargetRing}>
              <View style={styles.pickerPinShadowDot} />
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.mapControlPill,
            styles.pickerLayerTogglePill,
            pickerLayerButtonPositionStyle,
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
          <Text style={styles.mapControlText}>
            {mapType === 'hybrid' ? 'Satelit' : 'Peta'}
          </Text>
        </TouchableOpacity>

        <View
          pointerEvents="box-none"
          style={[styles.pickerConfirmCardWrapper, pickerCardWrapperStyle]}
        >
          <View style={styles.pickerConfirmCard}>
            <View style={styles.pickerCardHeader}>
              <Text style={styles.pickerCardTitle}>Tentukan Titik Kejadian</Text>
              <Text style={styles.pickerCardSubtitle}>
                Geser peta hingga pin pas di lokasi kejadian
              </Text>
            </View>

            <View style={styles.pickerCoordBox}>
              <View style={styles.pickerCoordTextGroup}>
                <Text style={styles.pickerCoordLabel}>Koordinat Terpilih</Text>
                <Text style={styles.pickerCoordValue}>
                  {formattedPickedCoordinate}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.pickerMyLocationBtn}
                onPress={handlePickerResetToGps}
                activeOpacity={0.82}
                hitSlop={DEFAULT_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Pusatkan pin ke lokasi GPS saya saat ini"
              >
                <Text style={styles.pickerMyLocationText}>Lokasi Saya</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.pickerActionRow}>
              <TouchableOpacity
                style={styles.pickerCancelBtn}
                onPress={handleCancelLocationPicker}
                activeOpacity={0.82}
                hitSlop={DEFAULT_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Batalkan pemilihan titik lokasi"
              >
                <Text style={styles.pickerCancelText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.pickerConfirmBtn}
                onPress={handleConfirmPickedLocation}
                activeOpacity={0.85}
                hitSlop={DEFAULT_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Gunakan lokasi ini untuk laporan baru"
              >
                <Text style={styles.pickerConfirmText}>Gunakan Lokasi Ini</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </>
    );
  };

  const renderMapSurface = () => {
    const NativeMapView = nativeMapsModule?.default;

    if (isWeb) {
      return (
        <WebMapView
          reports={filteredReports}
          selectedReport={isPickingLocation ? null : selectedReport}
          userLocation={userCoordinate}
          onSelectReport={handleSelectReport}
          onClearSelection={handleCloseDetail}
          onCenterChange={handleWebCenterChange}
          isPickingLocation={isPickingLocation}
          showOverlayPanel={false}
          mapType={mapType}
          recenterNonce={webRecenterNonce}
          recenterCoordinate={webRecenterTarget}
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
          onRegionChange={handleNativeRegionChange}
          onRegionChangeComplete={handleNativeRegionChangeComplete}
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

          {renderAccountAvatarButton()}

          {!anyModalVisible && !isPickingLocation && (
            <View style={[styles.mapControlsBar, landscapeControlsPositionStyle]}>
              {renderMapControlsButtons()}
            </View>
          )}

          {renderLocationPickerOverlays()}
        </View>

        {!isPickingLocation && (
          <View style={styles.sheetOuterLandscape}>
            <View style={styles.sheetInnerLandscape}>
              <View
                style={[
                  styles.sheetHeaderArea,
                  sheetHorizontalPaddingStyle,
                  sheetHeaderTopPaddingStyle,
                ]}
              >
                <View style={styles.sheetHeaderRow}>
                  <View style={styles.sheetTitleInlineGroup}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      Laporan Warga
                    </Text>
                    <View style={styles.reportCountPill}>
                      <Text style={styles.reportCountText}>
                        {filteredReports.length} Laporan
                      </Text>
                    </View>
                  </View>

                  {renderCreateReportButton()}
                </View>
              </View>

              <View style={[styles.sheetSearchSection, sheetHorizontalPaddingStyle]}>
                <SearchFilterBar
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                />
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
        )}

        <ReportDetailCard
          report={isPickingLocation ? null : selectedReport}
          userLocation={userCoordinate}
          onClose={handleCloseDetail}
        />

        <AddReportModal
          visible={isModalVisible}
          onClose={handleCloseModal}
          registeredNik={authNik}
          reporterName={authReporterName}
          selectedCoordinate={activePickedCoordinate}
          onChangeLocation={handleChangeLocationFromModal}
          onSubmit={handleAddReport}
        />

        <AuthModal
          visible={isAuthModalVisible}
          reasonMessage={authReasonMessage}
          onClose={handleCloseAuthModal}
          onAuthSuccess={handleAuthSuccess}
        />

        <AccountModal
          visible={isAccountModalVisible}
          onClose={handleCloseAccountModal}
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

      {renderAccountAvatarButton()}

      {!anyModalVisible && !isPickingLocation && (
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

      {renderLocationPickerOverlays()}

      {!isPickingLocation && (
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
              style={[
                styles.sheetHeaderArea,
                sheetHorizontalPaddingStyle,
                sheetHeaderTopPaddingStyle,
              ]}
            >
              <Pressable
                onPress={handleCycleSheetState}
                hitSlop={DEFAULT_HIT_SLOP}
                style={styles.sheetHandleHitArea}
                accessibilityRole="button"
                accessibilityLabel={sheetHeaderA11yLabel}
              >
                <View style={styles.sheetHandlePill} />
              </Pressable>

              <View style={styles.sheetHeaderRow}>
                <Pressable
                  onPress={handleCycleSheetState}
                  style={styles.sheetTitlePressable}
                  hitSlop={DEFAULT_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={sheetHeaderA11yLabel}
                >
                  <View style={styles.sheetTitleInlineGroup}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      Laporan Warga
                    </Text>
                    <View style={styles.reportCountPill}>
                      <Text style={styles.reportCountText}>
                        {filteredReports.length} Laporan
                      </Text>
                    </View>
                  </View>

                  {isDataBusy && !isSearching && sheetState !== 'collapsed' && (
                    <Text style={styles.sheetSyncSubtitle}>Memperbarui data...</Text>
                  )}
                </Pressable>

                {renderCreateReportButton()}
              </View>
            </View>

            <Animated.View
              pointerEvents={sheetState === 'collapsed' ? 'none' : 'auto'}
              style={[styles.sheetBodyContainer, sheetBodyAnimatedStyle]}
            >
              <View style={[styles.sheetSearchSection, sheetHorizontalPaddingStyle]}>
                <SearchFilterBar
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedCategory={selectedCategory}
                  onSelectCategory={setSelectedCategory}
                  onSearchFocus={handleSearchFocus}
                />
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
                scrollEnabled={sheetState !== 'collapsed'}
                removeClippedSubviews={Platform.OS === 'android'}
                initialNumToRender={8}
                maxToRenderPerBatch={8}
                windowSize={7}
              />
            </Animated.View>
          </View>
        </Animated.View>
      )}

      <ReportDetailCard
        report={isPickingLocation ? null : selectedReport}
        userLocation={userCoordinate}
        onClose={handleCloseDetail}
      />

      <AddReportModal
        visible={isModalVisible}
        onClose={handleCloseModal}
        registeredNik={authNik}
        reporterName={authReporterName}
        selectedCoordinate={activePickedCoordinate}
        onChangeLocation={handleChangeLocationFromModal}
        onSubmit={handleAddReport}
      />

      <AuthModal
        visible={isAuthModalVisible}
        reasonMessage={authReasonMessage}
        onClose={handleCloseAuthModal}
        onAuthSuccess={handleAuthSuccess}
      />

      <AccountModal
        visible={isAccountModalVisible}
        onClose={handleCloseAccountModal}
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
  avatarFloatingButton: {
    position: 'absolute',
    zIndex: 14,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1.5,
    borderColor: '#DCE5E1',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 5,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  avatarFloatingButtonActive: {
    backgroundColor: '#EFF4F2',
    borderColor: '#2F6F5E',
  },
  avatarFloatingImage: {
    width: '100%',
    height: '100%',
  },
  avatarFloatingInitials: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  guestIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  guestIconHead: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2F6F5E',
  },
  guestIconBody: {
    width: 18,
    height: 8,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    backgroundColor: '#2F6F5E',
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
  },
  sheetHandleHitArea: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  sheetHandlePill: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#CBD5D1',
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetTitlePressable: {
    flex: 1,
    minWidth: 0,
  },
  sheetTitleInlineGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
  },
  sheetTitle: {
    fontSize: 16,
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
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  reportCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F6F5E',
  },
  headerCreateContainer: {
    flexShrink: 0,
  },
  headerCreateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2F6F5E',
    borderWidth: 1,
    borderColor: '#235347',
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  headerCreateIcon: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 4,
  },
  headerCreateText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  sheetBodyContainer: {
    flex: 1,
  },
  sheetSearchSection: {
    paddingTop: 2,
    paddingBottom: 10,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  severityPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  severityPillHigh: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  severityDotHigh: {
    backgroundColor: '#DC2626',
  },
  severityPillMedium: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  severityDotMedium: {
    backgroundColor: '#D97706',
  },
  severityPillLow: {
    backgroundColor: '#E6F2EE',
    borderColor: '#A7C9BE',
  },
  severityDotLow: {
    backgroundColor: '#2F6F5E',
  },
  severityPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  severityTextHigh: {
    color: '#B91C1C',
  },
  severityTextMedium: {
    color: '#B45309',
  },
  severityTextLow: {
    color: '#235347',
  },
  pickerPinOverlay: {
    zIndex: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerPinAnchor: {
    width: 38,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerPinAssembly: {
    position: 'absolute',
    bottom: 5,
    alignItems: 'center',
  },
  pickerPinHead: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E07A52',
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.36,
    shadowRadius: 8,
    elevation: 8,
  },
  pickerPinInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  pickerPinStem: {
    width: 4,
    height: 14,
    marginTop: -2,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#C55D36',
    borderWidth: 0.75,
    borderColor: '#FFFFFF',
  },
  pickerPinTargetRing: {
    width: 24,
    height: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(224, 122, 82, 0.7)',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerPinShadowDot: {
    width: 10,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  pickerLayerTogglePill: {
    position: 'absolute',
    zIndex: 21,
  },
  pickerConfirmCardWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 22,
    alignItems: 'center',
  },
  pickerConfirmCard: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    padding: 18,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
  },
  pickerCardHeader: {
    gap: 3,
  },
  pickerCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E2925',
    letterSpacing: -0.2,
  },
  pickerCardSubtitle: {
    fontSize: 12.5,
    color: '#64746F',
  },
  pickerCoordBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pickerCoordTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  pickerCoordLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64746F',
  },
  pickerCoordValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E2925',
    marginTop: 2,
  },
  pickerMyLocationBtn: {
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexShrink: 0,
  },
  pickerMyLocationText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#235347',
  },
  pickerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pickerCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F6F8F7',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E2925',
  },
  pickerConfirmBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#2F6F5E',
    borderWidth: 1,
    borderColor: '#235347',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#235347',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  pickerConfirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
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
});
