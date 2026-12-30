import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface CloseIconProps {
  size?: number;
  color?: string;
}

function CloseIcon({ size = 16, color = theme.color.text.placeholder }: CloseIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default CloseIcon;
