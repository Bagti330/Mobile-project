import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Platform,
  TouchableOpacity,
  ScrollView,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

const isWeb = Platform.OS === 'web';

export default function HomeScreen() {
  const { width, height } = useWindowDimensions();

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

  const enqueueOfflineReport = useNetworkStore((state) => state.enqueueOfflineReport);
  const flushQueue = useNetworkStore((state) => state.flushQueue);
  const syncReport = useCallback(
    (item: Parameters<typeof syncReportToServer>[0]) =>
      syncReportToServer(item, useAuthStore.getState().token),
    []
  );
  useNetworkSync(syncReport);

  const {
    location,
    errorMsg,
  } = useLocationTracking();

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const filteredReports = useReportSearch(reports, searchQuery);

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

  const currentLat = location
    ? location.coords.latitude
    : -7.96662;

  const currentLon = location
    ? location.coords.longitude
    : 112.63263;

  const handleAddReport = async (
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
  };

  if (isWeb) {
    if (!isMounted) {
      return <SafeAreaView style={styles.container} />;
    }

    const mapHeight = Math.max(height * 0.55, 320);

    const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
      currentLon - 0.02
    }%2C${currentLat - 0.02}%2C${currentLon + 0.02}%2C${
      currentLat + 0.02
    }&layer=mapnik&marker=${currentLat}%2C${currentLon}`;

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>
            Civic Pulse (Web Preview)
          </Text>

          <Text style={styles.headerSubtitle}>
            Pantau & Laporkan Infrastruktur Kota
          </Text>

          <TextInput
            accessibilityLabel="Cari laporan warga"
            placeholder="Cari laporan, kategori, atau deskripsi"
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
            returnKeyType="search"
          />

          <StatusBanner permissionError={errorMsg} />
        </View>

        <View style={styles.webContentWrapper}>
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

          <View style={styles.webListSection}>
            <Text style={styles.webListTitle}>
              Daftar Laporan Masuk ({filteredReports.length})
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {filteredReports.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setSelectedReport(item)}
                  style={styles.webListItem}
                >
                  <View>
                    <Text style={styles.webItemTitle}>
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
                    <Text style={styles.severityText}>
                      {item.severity}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
              {filteredReports.length === 0 && (
                <Text style={styles.emptySearchText}>
                  Tidak ada laporan yang cocok.
                </Text>
              )}
            </ScrollView>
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
          onClose={() => setSelectedReport(null)}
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
  const PROVIDER_DEFAULT =
    require('react-native-maps').PROVIDER_DEFAULT;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top']}
    >
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>
          Civic Pulse
        </Text>

        <Text style={styles.headerSubtitle}>
          Pantau & Laporkan Infrastruktur Kota
        </Text>

        <TextInput
          accessibilityLabel="Cari laporan warga"
          placeholder="Cari laporan, kategori, atau deskripsi"
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
          returnKeyType="search"
        />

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
        onPress={() => setSelectedReport(null)}
      >
        {filteredReports.map((report) => (
          <CustomMarker
            key={report.id}
            report={report}
            onSelect={(item) => setSelectedReport(item)}
          />
        ))}
      </MapView>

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
        onClose={() => setSelectedReport(null)}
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

  searchInput: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    fontSize: 13,
    color: '#0f172a',
  },

  webContentWrapper: {
    flex: 1,
    marginTop: 95,
  },

  webListSection: {
    flex: 1,
    padding: 16,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },

  webListTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 10,
    color: '#0f172a',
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

  bgRed: {
    backgroundColor: '#ef4444',
  },

  bgOrange: {
    backgroundColor: '#f59e0b',
  },

  bgGreen: {
    backgroundColor: '#10b981',
  },

  locationButton: {
    position: 'absolute',
    top: 155,
    right: 16,
    zIndex: 15,
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },

  locationButtonText: {
    color: '#0369a1',
    fontWeight: '600',
    fontSize: 12,
  },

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
