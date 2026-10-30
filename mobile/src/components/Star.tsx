import React from 'react';
import Svg, { Path } from 'react-native-svg';

// The favorite star, drawn so it's the same on every phone (★ in Public Sans
// falls back to whatever system font has it). Outlined when off, filled
// when on.

interface Props {
  filled: boolean;
  color: string;
  size?: number;
}

const STAR =
  'M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.15l-5.62 2.95 1.07-6.27L2.9 9.4l6.3-.9z';

export function Star({ filled, color, size = 22 }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={STAR} fill={filled ? color : 'none'} stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}
