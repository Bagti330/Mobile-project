import React, { useCallback, useMemo, type ComponentType, type ReactNode } from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';
import type { ReportItem, SeverityLevel } from '../types/report';

interface NativeMarkerProps {
  coordinate: {
    latitude: number;
    longitude: number;
  };
  onPress?: () => void;
  tracksViewChanges?: boolean;
  children?: ReactNode;
}

interface CustomMarkerProps {
  report: ReportItem;
  onSelect: (report: ReportItem) => void;
}

const NativeMarker: ComponentType<NativeMarkerProps> | null =
  Platform.OS === 'web'
    ? null
    : (require('react-native-maps') as { Marker: ComponentType<NativeMarkerProps> }).Marker;

const getMarkerColor = (severity: SeverityLevel): string => {
  if (severity === 'Tinggi') {
    return '#ef4444';
  }
  if (severity === 'Sedang') {
    return '#f59e0b';
  }
  return '#10b981';
};

const CustomMarkerComponent = ({ report, onSelect }: CustomMarkerProps) => {
  const handlePress = useCallback(() => {
    onSelect(report);
  }, [onSelect, report]);

  const badgeStyle = useMemo(
    () => [styles.badge, { backgroundColor: getMarkerColor(report.severity) }],
    [report.severity]
  );

  if (!NativeMarker) {
    return null;
  }

  return (
    <NativeMarker
      coordinate={report.coordinate}
      onPress={handlePress}
      tracksViewChanges={false}
    >
      <View style={styles.markerWrapper}>
        <View style={badgeStyle}>
          <Text style={styles.badgeText}>!</Text>
        </View>
      </View>
    </NativeMarker>
  );
};

export const CustomMarker = React.memo(
  CustomMarkerComponent,
  (prevProps, nextProps) =>
    prevProps.report.id === nextProps.report.id &&
    prevProps.report.severity === nextProps.report.severity &&
    prevProps.report.title === nextProps.report.title &&
    prevProps.report.coordinate.latitude === nextProps.report.coordinate.latitude &&
    prevProps.report.coordinate.longitude === nextProps.report.coordinate.longitude &&
    prevProps.onSelect === nextProps.onSelect
);

CustomMarker.displayName = 'CustomMarker';

const styles = StyleSheet.create({
  markerWrapper: {
    padding: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 6,
  },
  badgeText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
