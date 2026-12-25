import React, { useMemo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReportItem, SeverityLevel } from '../types/report';
import { calculateDistanceInKm } from '../utils/haversine';

interface ReportDetailCardProps {
  report: ReportItem | null;
  userLocation?: {
    latitude: number;
    longitude: number;
  } | null;
  onClose: () => void;
}

const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const getSeverityBadgeStyle = (severity: SeverityLevel): ViewStyle => {
  if (severity === 'Tinggi') {
    return styles.severityHigh;
  }
  if (severity === 'Sedang') {
    return styles.severityMedium;
  }
  return styles.severityLow;
};

const formatDistanceLabel = (distanceKm: number): string => {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(2)} km`;
};

export const ReportDetailCard = React.memo(
  ({ report, userLocation = null, onClose }: ReportDetailCardProps) => {
    const insets = useSafeAreaInsets();

    const distanceLabel = useMemo(() => {
      if (!report || !userLocation) {
        return null;
      }
      if (
        !Number.isFinite(userLocation.latitude) ||
        !Number.isFinite(userLocation.longitude) ||
        !Number.isFinite(report.coordinate.latitude) ||
        !Number.isFinite(report.coordinate.longitude)
      ) {
        return null;
      }
      const distanceKm = calculateDistanceInKm(userLocation, report.coordinate);
      if (!Number.isFinite(distanceKm)) {
        return null;
      }
      return formatDistanceLabel(distanceKm);
    }, [report, userLocation]);

    const cardPositionStyle = useMemo<ViewStyle>(
      () => ({
        bottom: Math.max(insets.bottom + 14, 20),
        left: Math.max(insets.left + 14, 16),
        right: Math.max(insets.right + 14, 16),
      }),
      [insets.bottom, insets.left, insets.right]
    );

    if (!report) {
      return null;
    }

    return (
      <View style={[styles.card, cardPositionStyle]}>
        <View style={styles.header}>
          <View style={styles.badgeGroup}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{report.category}</Text>
            </View>

            <View style={[styles.severityBadge, getSeverityBadgeStyle(report.severity)]}>
              <Text style={styles.severityText}>{report.severity}</Text>
            </View>

            {distanceLabel && (
              <View style={styles.distanceBadge}>
                <View style={styles.distanceDot} />
                <Text style={styles.distanceText}>{distanceLabel}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={styles.closeButton}
            activeOpacity={0.75}
            hitSlop={CLOSE_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Tutup detail laporan"
          >
            <Text style={styles.closeIcon}>×</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>{report.title}</Text>
        <Text style={styles.timestamp}>{report.timestamp}</Text>
        <Text style={styles.desc}>{report.description}</Text>
      </View>
    );
  }
);

ReportDetailCard.displayName = 'ReportDetailCard';

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    zIndex: 25,
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    elevation: 8,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  badgeGroup: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  categoryBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryText: {
    color: '#047857',
    fontSize: 11,
    fontWeight: '700',
  },
  severityBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  severityHigh: {
    backgroundColor: '#DC2626',
  },
  severityMedium: {
    backgroundColor: '#D97706',
  },
  severityLow: {
    backgroundColor: '#059669',
  },
  severityText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  distanceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  distanceText: {
    color: '#065F46',
    fontSize: 11,
    fontWeight: '700',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 20,
    lineHeight: 22,
    color: '#334155',
    fontWeight: '600',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  timestamp: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    color: '#475569',
    marginTop: 8,
  },
});
