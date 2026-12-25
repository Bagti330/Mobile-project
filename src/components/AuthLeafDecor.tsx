import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

interface BotanicalSprigProps {
  width: number;
  height: number;
  fillColor: string;
  stemColor: string;
  flipX?: boolean;
  rotateDeg?: number;
  style?: StyleProp<ViewStyle>;
}

const DARK_LEAF_FILL = 'rgba(15, 45, 36, 0.28)';
const DARK_STEM_STROKE = 'rgba(15, 45, 36, 0.34)';
const LIGHT_LEAF_FILL = 'rgba(195, 232, 212, 0.14)';
const LIGHT_STEM_STROKE = 'rgba(195, 232, 212, 0.2)';

const BotanicalSprig = React.memo(
  ({
    width,
    height,
    fillColor,
    stemColor,
    flipX = false,
    rotateDeg = 0,
    style,
  }: BotanicalSprigProps) => {
    const transformStyle: ViewStyle = {
      transform: [
        { scaleX: flipX ? -1 : 1 },
        { rotate: `${rotateDeg}deg` },
      ],
    };

    return (
      <View
        pointerEvents="none"
        accessible={false}
        style={[styles.sprigWrapper, transformStyle, style]}
      >
        <Svg width={width} height={height} viewBox="0 0 180 220" fill="none">
          <G>
            <Path
              d="M24 210 C42 158 76 110 132 34"
              stroke={stemColor}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <Path
              d="M128 38 C132 14 154 6 168 12 C164 32 146 46 128 38 Z"
              fill={fillColor}
            />
            <Path
              d="M92 84 C64 62 56 34 72 18 C92 30 102 58 92 84 Z"
              fill={fillColor}
            />
            <Path
              d="M104 74 C128 62 158 64 170 80 C152 96 124 94 104 74 Z"
              fill={fillColor}
            />
            <Path
              d="M62 130 C30 112 18 82 32 62 C56 72 70 102 62 130 Z"
              fill={fillColor}
            />
            <Path
              d="M76 120 C106 108 140 112 154 132 C134 150 100 144 76 120 Z"
              fill={fillColor}
            />
            <Path
              d="M40 174 C14 162 4 134 14 114 C36 122 50 148 40 174 Z"
              fill={fillColor}
            />
            <Path
              d="M52 164 C80 156 110 162 122 182 C102 196 72 188 52 164 Z"
              fill={fillColor}
            />
          </G>
        </Svg>
      </View>
    );
  }
);

BotanicalSprig.displayName = 'BotanicalSprig';

export const WelcomeLeafBackdrop = React.memo(() => {
  return (
    <View pointerEvents="none" accessible={false} style={styles.backdropLayer}>
      <BotanicalSprig
        width={176}
        height={216}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        rotateDeg={136}
        style={styles.welcomeTopLeftDark}
      />
      <BotanicalSprig
        width={150}
        height={184}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        rotateDeg={118}
        style={styles.welcomeTopLeftLight}
      />

      <BotanicalSprig
        width={176}
        height={216}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        flipX={true}
        rotateDeg={142}
        style={styles.welcomeTopRightDark}
      />
      <BotanicalSprig
        width={148}
        height={182}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        flipX={true}
        rotateDeg={120}
        style={styles.welcomeTopRightLight}
      />

      <BotanicalSprig
        width={168}
        height={206}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        rotateDeg={54}
        style={styles.welcomeMidLeftDark}
      />
      <BotanicalSprig
        width={140}
        height={172}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        rotateDeg={72}
        style={styles.welcomeMidLeftLight}
      />

      <BotanicalSprig
        width={168}
        height={206}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        flipX={true}
        rotateDeg={58}
        style={styles.welcomeMidRightDark}
      />
      <BotanicalSprig
        width={140}
        height={172}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        flipX={true}
        rotateDeg={74}
        style={styles.welcomeMidRightLight}
      />
    </View>
  );
});

WelcomeLeafBackdrop.displayName = 'WelcomeLeafBackdrop';

export const HeaderLeafBackdrop = React.memo(() => {
  return (
    <View pointerEvents="none" accessible={false} style={styles.backdropLayer}>
      <BotanicalSprig
        width={156}
        height={190}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        rotateDeg={132}
        style={styles.headerTopLeftDark}
      />
      <BotanicalSprig
        width={132}
        height={162}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        rotateDeg={112}
        style={styles.headerTopLeftLight}
      />

      <BotanicalSprig
        width={164}
        height={200}
        fillColor={DARK_LEAF_FILL}
        stemColor={DARK_STEM_STROKE}
        flipX={true}
        rotateDeg={148}
        style={styles.headerRightDark}
      />
      <BotanicalSprig
        width={138}
        height={170}
        fillColor={LIGHT_LEAF_FILL}
        stemColor={LIGHT_STEM_STROKE}
        flipX={true}
        rotateDeg={126}
        style={styles.headerRightLight}
      />
    </View>
  );
});

HeaderLeafBackdrop.displayName = 'HeaderLeafBackdrop';

const styles = StyleSheet.create({
  backdropLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  sprigWrapper: {
    position: 'absolute',
  },
  welcomeTopLeftDark: {
    top: -46,
    left: -42,
  },
  welcomeTopLeftLight: {
    top: -18,
    left: -14,
  },
  welcomeTopRightDark: {
    top: -44,
    right: -42,
  },
  welcomeTopRightLight: {
    top: -14,
    right: -12,
  },
  welcomeMidLeftDark: {
    top: '33%',
    left: -62,
  },
  welcomeMidLeftLight: {
    top: '39%',
    left: -40,
  },
  welcomeMidRightDark: {
    top: '34%',
    right: -62,
  },
  welcomeMidRightLight: {
    top: '40%',
    right: -40,
  },
  headerTopLeftDark: {
    top: -54,
    left: -46,
  },
  headerTopLeftLight: {
    top: -24,
    left: -20,
  },
  headerRightDark: {
    top: -40,
    right: -44,
  },
  headerRightLight: {
    top: -10,
    right: -18,
  },
});
