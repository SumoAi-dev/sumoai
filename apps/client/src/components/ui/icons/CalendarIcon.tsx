import Svg, { Path, Rect } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface CalendarIconProps {
  size?: number;
  color?: string;
}

function CalendarIcon({ size = 16, color = theme.color.text.tertiary }: CalendarIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x={4}
        y={5}
        width={16}
        height={15}
        rx={2}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
      <Path d="M4 10h16M9 3v4M15 3v4" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export default CalendarIcon;
