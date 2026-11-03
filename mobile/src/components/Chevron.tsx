import React from 'react';
import { StyleSheet, View } from 'react-native';

// A chevron drawn from two borders of a rotated square — no icon library
// yet (weather icons are planned separately). The ‹ › characters in Public
// Sans are too small and sit low, so they don't center in a button.

interface Props {
  direction: 'left' | 'right' | 'up' | 'down';
  color: string;
  size?: number; // length of each arm
}

const TRANSFORMS = {
  left: (size: number) => [{ translateX: size * 0.2 }, { rotate: '45deg' }],
  right: (size: number) => [{ translateX: -size * 0.2 }, { rotate: '-135deg' }],
  up: (size: number) => [{ translateY: size * 0.2 }, { rotate: '135deg' }],
  down: (size: number) => [{ translateY: -size * 0.2 }, { rotate: '-45deg' }],
};

export function Chevron({ direction, color, size = 10 }: Props) {
  return (
    <View
      style={[
        styles.chevron,
        {
          width: size,
          height: size,
          borderColor: color,
          // The visual point sits off the box's center; nudge it back so the
          // chevron looks centered in its button.
          transform: TRANSFORMS[direction](size),
        },
      ]}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  chevron: { borderLeftWidth: 2, borderBottomWidth: 2 },
});
