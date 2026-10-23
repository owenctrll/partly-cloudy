import React from 'react';
import { StyleSheet, View } from 'react-native';

// A chevron drawn from two borders of a rotated square — no icon library
// yet (weather icons are planned separately). The ‹ › characters in Public
// Sans are too small and sit low, so they don't center in a button.

interface Props {
  direction: 'left' | 'right';
  color: string;
  size?: number; // length of each arm
}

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
          transform: [{ translateX: direction === 'left' ? size * 0.2 : -size * 0.2 }, { rotate: direction === 'left' ? '45deg' : '-135deg' }],
        },
      ]}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  chevron: { borderLeftWidth: 2, borderBottomWidth: 2 },
});
