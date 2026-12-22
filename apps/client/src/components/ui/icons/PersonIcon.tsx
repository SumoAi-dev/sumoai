import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface PersonIconProps {
  size?: number;
  color?: string;
}

function PersonIcon({ size = 24, color = theme.color.text.primary }: PersonIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={9} r={4} fill="none" stroke={color} strokeWidth={1.8} />
      <Path
        d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
    </Svg>
  );
}

export default PersonIcon;
