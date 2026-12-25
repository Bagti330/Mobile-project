import React, { useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReportItem, SeverityLevel } from '../types/report';
import { calculateDistanceInKm } from '../utils/haversine';
import { formatCompactIndonesianDateTime } from '../utils/formatDateTime';

interface ReportDetailCardProps {
  report: ReportItem | null;
  userLocation?: {
    latitude: number;
    longitude: number;
  } | null;
  onClose: () => void;
}

const CLOSE_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const getSeverityBadgeTheme = (
  severity: SeverityLevel
): { container: ViewStyle; dot: ViewStyle; text: TextStyle } => {
  if (severity === 'Tinggi') {
    return {
      container: styles.severityHigh,
      dot: styles.severityDotHigh,
      text: styles.severityTextHigh,
    };
  }
  if (severity === 'Sedang') {
    return {
      container: styles.severityMedium,
      dot: styles.severityDotMedium,
      text: styles.severityTextMedium,
    };
  }
  return {
    container: styles.severityLow,
    dot: styles.severityDotLow,
    text: styles.severityTextLow,
  };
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

    const formattedTimestamp = useMemo(() => {
      if (!report) {
        return '';
      }
      return formatCompactIndonesianDateTime(report.createdAt ?? report.timestamp);
    }, [report]);

    if (!report) {
      return null;
    }

    const severityTheme = getSeverityBadgeTheme(report.severity);

    return (
      <View style={[styles.card, cardPositionStyle]}>
        <View style={styles.header}>
          <View style={styles.badgeGroup}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{report.category}</Text>
            </View>

            <View style={[styles.severityBadge, severityTheme.container]}>
              <View style={[styles.severityDot, severityTheme.dot]} />
              <Text style={[styles.severityText, severityTheme.text]}>
                {report.severity}
              </Text>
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
        <Text style={styles.timestamp}>{formattedTimestamp}</Text>
        <Text style={styles.desc}>{report.description}</Text>
      </View>
    );
  }
);

ReportDetailCard.displayName = 'ReportDetailCard';

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    zIndex: 30,
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    elevation: 10,
    shadowColor: '#1E2925',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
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
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryText: {
    color: '#2F6F5E',
    fontSize: 11,
    fontWeight: '700',
  },
  severityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  severityHigh: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  severityDotHigh: {
    backgroundColor: '#DC2626',
  },
  severityTextHigh: {
    color: '#B91C1C',
  },
  severityMedium: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  severityDotMedium: {
    backgroundColor: '#D97706',
  },
  severityTextMedium: {
    color: '#B45309',
  },
  severityLow: {
    backgroundColor: '#E6F2EE',
    borderColor: '#A7C9BE',
  },
  severityDotLow: {
    backgroundColor: '#2F6F5E',
  },
  severityTextLow: {
    color: '#235347',
  },
  severityText: {
    fontSize: 11,
    fontWeight: '700',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF4F2',
    borderWidth: 1,
    borderColor: '#DCE5E1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  distanceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#2F6F5E',
  },
  distanceText: {
    color: '#235347',
    fontSize: 11,
    fontWeight: '700',
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF4F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    fontSize: 20,
    lineHeight: 22,
    color: '#1E2925',
    fontWeight: '600',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E2925',
    marginTop: 10,
  },
  timestamp: {
    fontSize: 12,
    color: '#85948E',
    marginTop: 2,
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    color: '#64746F',
    marginTop: 8,
  },
});
