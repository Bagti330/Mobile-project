import React from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';
import { ReportItem } from '../types/report';

interface CustomMarkerProps {
  report: ReportItem;
  onSelect: (report: ReportItem) => void;
}

const CustomMarkerComponent = ({ report, onSelect }: CustomMarkerProps) => {
  if (Platform.OS === 'web') return null;

  const { Marker } = require('react-native-maps');

  const markerColor =
    report.severity === 'Tinggi'
      ? '#ef4444'
      : report.severity === 'Sedang'
      ? '#f59e0b'
      : '#10b981';

  return (
    <Marker
      coordinate={report.coordinate}
      onPress={() => onSelect(report)}
      tracksViewChanges={false} // Kunci utama optimasi 60 FPS di react-native-maps
    >
      <View style={[styles.badge, { backgroundColor: markerColor }]}>
        <Text style={styles.badgeText}>!</Text>
      </View>
    </Marker>
  );
};

// Hanya render ulang jika ID, tingkat bahaya, atau koordinat berubah
export const CustomMarker = React.memo(
  CustomMarkerComponent,
  (prevProps, nextProps) =>
    prevProps.report.id === nextProps.report.id &&
    prevProps.report.severity === nextProps.report.severity &&
    prevProps.report.coordinate.latitude === nextProps.report.coordinate.latitude &&
    prevProps.report.coordinate.longitude === nextProps.report.coordinate.longitude
);

const styles = StyleSheet.create({
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
    elevation: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});