import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ChevronLeftIconProps {
  size?: number;
  color?: string;
}

function ChevronLeftIcon({ size = 20, color = theme.color.text.primary }: ChevronLeftIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default ChevronLeftIcon;
