import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface CopyIconProps {
  size?: number;
  color?: string;
}

function CopyIcon({ size = 16, color = theme.color.text.placeholder }: CopyIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M10 3.5h5.5L20 8v9.5a1 1 0 0 1-1 1h-2"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M5 6.5h6.5L16 11v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M7 14h6M7 17.5h6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export default CopyIcon;
