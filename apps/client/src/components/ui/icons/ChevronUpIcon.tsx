import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ChevronUpIconProps {
  size?: number;
  color?: string;
}

function ChevronUpIcon({ size = 18, color = theme.color.brand.primary }: ChevronUpIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 15l7-7 7 7"
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default ChevronUpIcon;
