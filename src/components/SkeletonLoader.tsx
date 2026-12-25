import React, { useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

export interface SkeletonBoxProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const SkeletonBox = React.memo(
  ({
    width = '100%',
    height,
    borderRadius = 8,
    style,
  }: SkeletonBoxProps) => {
    const opacity = useSharedValue(0.4);

    useEffect(() => {
      opacity.value = withRepeat(
        withTiming(0.95, {
          duration: 850,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true
      );

      return () => {
        cancelAnimation(opacity);
      };
    }, [opacity]);

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
    }));

    const dimensionStyle = useMemo<ViewStyle>(
      () => ({
        width,
        height,
        borderRadius,
      }),
      [borderRadius, height, width]
    );

    return (
      <Animated.View
        style={[
          styles.skeletonBase,
          dimensionStyle,
          animatedStyle,
          style,
        ]}
      />
    );
  }
);

SkeletonBox.displayName = 'SkeletonBox';

export interface SkeletonPresetProps {
  style?: StyleProp<ViewStyle>;
}

export const MapHeaderSkeleton = React.memo(({ style }: SkeletonPresetProps) => {
  return (
    <View style={[styles.headerCard, style]}>
      <View style={styles.headerTopRow}>
        <View style={styles.headerTextGroup}>
          <SkeletonBox width="48%" height={20} borderRadius={6} />
          <SkeletonBox
            width="72%"
            height={12}
            borderRadius={6}
            style={styles.subtitleGap}
          />
        </View>
        <SkeletonBox width={92} height={30} borderRadius={10} />
      </View>

      <SkeletonBox
        width="100%"
        height={38}
        borderRadius={10}
        style={styles.searchGap}
      />

      <View style={styles.chipRow}>
        <SkeletonBox width={70} height={28} borderRadius={14} />
        <SkeletonBox width={104} height={28} borderRadius={14} />
        <SkeletonBox width={118} height={28} borderRadius={14} />
      </View>
    </View>
  );
});

MapHeaderSkeleton.displayName = 'MapHeaderSkeleton';

export const ReportCardSkeleton = React.memo(({ style }: SkeletonPresetProps) => {
  return (
    <View style={[styles.reportCard, style]}>
      <View style={styles.reportCardHeader}>
        <View style={styles.reportCardTextGroup}>
          <SkeletonBox width="72%" height={15} borderRadius={6} />
          <SkeletonBox
            width="52%"
            height={12}
            borderRadius={6}
            style={styles.metaGap}
          />
        </View>
        <SkeletonBox width={58} height={22} borderRadius={12} />
      </View>
    </View>
  );
});

ReportCardSkeleton.displayName = 'ReportCardSkeleton';

const styles = StyleSheet.create({
  skeletonBase: {
    backgroundColor: '#E1E9E5',
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#DCE5E1',
    minHeight: 138,
    elevation: 3,
    shadowColor: '#1E2925',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextGroup: {
    flex: 1,
  },
  subtitleGap: {
    marginTop: 6,
  },
  searchGap: {
    marginTop: 10,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  reportCard: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E6ECE9',
    minHeight: 92,
    justifyContent: 'center',
  },
  reportCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reportCardTextGroup: {
    flex: 1,
  },
  metaGap: {
    marginTop: 8,
  },
});
