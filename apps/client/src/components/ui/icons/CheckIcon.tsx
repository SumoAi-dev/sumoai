import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface CheckIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

function CheckIcon({
  size = 16,
  color = theme.color.brand.primary,
  strokeWidth = 3,
}: CheckIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default CheckIcon;
