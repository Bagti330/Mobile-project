import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Platform,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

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

  const headerTopOffset = isWeb ? 16 : Math.max(insets.top + 8, 16);

  if (!isHydrated || (isWeb && !isMounted)) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.skeletonScreen}>
          <MapHeaderSkeleton />
          <View style={styles.skeletonListGroup}>
            <ReportCardSkeleton />
            <ReportCardSkeleton />
            <ReportCardSkeleton />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (isWeb) {
    const mapHeight = isListExpanded
      ? Math.max(height * 0.52, 280)
      : Math.max(height - 130, 420);

    const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
      currentLon - 0.02
    }%2C${currentLat - 0.02}%2C${currentLon + 0.02}%2C${
      currentLat + 0.02
    }&layer=mapnik&marker=${currentLat}%2C${currentLon}`;

    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={[styles.headerContainer, { top: headerTopOffset }]}>
          <View style={styles.headerTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Civic Pulse (Web Preview)</Text>
              {isHeaderExpanded && (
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
            { marginTop: isHeaderExpanded ? 155 : 75 },
          ]}
        >
          <View
            style={{
              width: '100%',
              height: mapHeight,
              overflow: 'hidden',
            }}
          >
            <iframe
              src={osmUrl}
              width={width}
              height={mapHeight}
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
              !isListExpanded && styles.webListCollapsed,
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
                    <View>
                      <Text style={styles.webItemTitle}>{item.title}</Text>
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

        {!selectedReport && (
          <TouchableOpacity
            style={styles.fabButton}
            activeOpacity={0.8}
            onPress={() => setIsModalVisible(true)}
          >
            <Text style={styles.fabIcon}>+</Text>
            <Text style={styles.fabText}>Buat Laporan</Text>
          </TouchableOpacity>
        )}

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
      <View style={[styles.headerContainer, { top: headerTopOffset }]}>
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Civic Pulse</Text>
            {isHeaderExpanded && (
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
            { bottom: Math.max(insets.bottom + 84, 96) },
          ]}
        >
          <ReportCardSkeleton />
        </View>
      )}

      {!selectedReport && (
        <TouchableOpacity
          style={[
            styles.fabButton,
            { bottom: Math.max(insets.bottom + 20, 30) },
          ]}
          activeOpacity={0.8}
          onPress={() => setIsModalVisible(true)}
        >
          <Text style={styles.fabIcon}>+</Text>
          <Text style={styles.fabText}>Buat Laporan</Text>
        </TouchableOpacity>
      )}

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
  inlineSkeletonGap: {
    marginBottom: 10,
  },
  nativeLocationSkeleton: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 15,
  },
  headerContainer: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 16 : 50,
    left: 16,
    right: 16,
    zIndex: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    padding: 14,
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
  webListSection: {
    flex: 1,
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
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
  },
  webListTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#0f172a',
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
  fabButton: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    elevation: 6,
    zIndex: 20,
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
