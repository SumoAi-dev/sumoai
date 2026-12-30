import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ClockIconProps {
  size?: number;
  color?: string;
}

function ClockIcon({ size = 16, color = theme.color.text.tertiary }: ClockIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8} fill="none" stroke={color} strokeWidth={1.8} />
      <Path d="M12 8v4.5l3 2" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export default ClockIcon;
