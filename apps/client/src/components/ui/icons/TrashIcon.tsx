import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface TrashIconProps {
  size?: number;
  color?: string;
}

function TrashIcon({ size = 16, color = theme.color.status.error }: TrashIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default TrashIcon;
