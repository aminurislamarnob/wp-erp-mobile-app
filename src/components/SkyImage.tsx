import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SKY_GRADIENTS, type SkyPhase } from './SkyBackdrop';

/**
 * Painted landscape behind the dashboard clock card, one per phase.
 *
 * The images are portrait (2:3) and always taller than the card (square
 * on a phone, very wide on the web), so the image spans the card width
 * at its own aspect ratio and is pinned to the bottom: the horizon
 * (70–82% down each image) stays in view and only upper sky is cropped.
 */

const IMAGES: Record<SkyPhase, { src: number; aspect: number }> = {
  morning: { src: require('../../assets/sky/morning.webp'), aspect: 1448 / 1086 },
  day: { src: require('../../assets/sky/day.webp'), aspect: 1536 / 1024 },
  night: { src: require('../../assets/sky/night.webp'), aspect: 1536 / 1024 },
  midnight: { src: require('../../assets/sky/midnight.webp'), aspect: 1536 / 1024 },
};

// The card's own blue/indigo gradient is laid over the painting at high
// opacity, so the scene reads as a tint behind the text rather than a photo.
const TINT_TOP = 0.8;
const TINT_BOTTOM = 0.7;

function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export function SkyImage({ phase }: { phase: SkyPhase }) {
  const { src, aspect } = IMAGES[phase];
  const [c1, c2, c3] = SKY_GRADIENTS[phase];

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <Image
        source={src}
        resizeMode="cover"
        fadeDuration={250}
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '100%',
          aspectRatio: 1 / aspect,
          // Percentage margins resolve against the card width, so this trims
          // ~8% of the image height (foreground foliage) off the bottom.
          marginBottom: `-${(aspect * 8).toFixed(2)}%` as `${number}%`,
        }}
      />
      <LinearGradient
        colors={[withAlpha(c1, TINT_TOP), withAlpha(c2, (TINT_TOP + TINT_BOTTOM) / 2), withAlpha(c3, TINT_BOTTOM)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
