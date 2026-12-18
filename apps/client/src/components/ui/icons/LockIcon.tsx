import Svg, { Path, Rect } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface LockIconProps {
  size?: number;
  color?: string;
}

function LockIcon({ size = 16, color = theme.color.text.placeholder }: LockIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x={5}
        y={11}
        width={14}
        height={9}
        rx={2}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export default LockIcon;
