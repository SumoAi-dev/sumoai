import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface CameraIconProps {
  size?: number;
  color?: string;
}

function CameraIcon({ size = 28, color = theme.color.text.placeholder }: CameraIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx={12} cy={13} r={3.3} fill="none" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

export default CameraIcon;
