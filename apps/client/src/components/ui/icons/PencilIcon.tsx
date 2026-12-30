import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface PencilIconProps {
  size?: number;
  color?: string;
}

function PencilIcon({ size = 16, color = theme.color.text.secondary }: PencilIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 20h4L19 9l-4-4L4 16z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default PencilIcon;
