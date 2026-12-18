import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ChevronRightIconProps {
  size?: number;
  color?: string;
}

function ChevronRightIcon({
  size = 18,
  color = theme.color.text.secondary,
}: ChevronRightIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M9 5l7 7-7 7"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default ChevronRightIcon;
