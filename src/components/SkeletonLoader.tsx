import React, { useEffect } from 'react';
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

export const SkeletonBox = ({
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

  return (
    <Animated.View
      style={[
        styles.skeletonBase,
        {
          width,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

export interface SkeletonPresetProps {
  style?: StyleProp<ViewStyle>;
}

export const MapHeaderSkeleton = ({ style }: SkeletonPresetProps) => {
  return (
    <View style={[styles.headerCard, style]}>
      <View style={styles.headerTopRow}>
        <View style={styles.headerTextGroup}>
          <SkeletonBox width="52%" height={20} borderRadius={6} />
          <SkeletonBox
            width="76%"
            height={12}
            borderRadius={6}
            style={styles.subtitleGap}
          />
        </View>
        <SkeletonBox width={88} height={30} borderRadius={8} />
      </View>

      <SkeletonBox
        width="100%"
        height={38}
        borderRadius={10}
        style={styles.searchGap}
      />

      <View style={styles.chipRow}>
        <SkeletonBox width={68} height={26} borderRadius={13} />
        <SkeletonBox width={96} height={26} borderRadius={13} />
        <SkeletonBox width={112} height={26} borderRadius={13} />
      </View>
    </View>
  );
};

export const ReportCardSkeleton = ({ style }: SkeletonPresetProps) => {
  return (
    <View style={[styles.reportCard, style]}>
      <View style={styles.reportCardHeader}>
        <View style={styles.reportCardTextGroup}>
          <SkeletonBox width="70%" height={16} borderRadius={6} />
          <SkeletonBox
            width="48%"
            height={12}
            borderRadius={6}
            style={styles.metaGap}
          />
        </View>
        <SkeletonBox width={64} height={22} borderRadius={11} />
      </View>
      <SkeletonBox
        width="92%"
        height={12}
        borderRadius={6}
        style={styles.descGap}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  skeletonBase: {
    backgroundColor: '#cbd5e1',
  },
  headerCard: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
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
    marginTop: 8,
  },
  searchGap: {
    marginTop: 12,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  reportCard: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  reportCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  reportCardTextGroup: {
    flex: 1,
  },
  metaGap: {
    marginTop: 6,
  },
  descGap: {
    marginTop: 10,
  },
});
