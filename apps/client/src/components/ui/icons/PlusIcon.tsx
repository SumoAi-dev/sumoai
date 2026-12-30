import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface PlusIconProps {
  size?: number;
  color?: string;
}

function PlusIcon({ size = 14, color = theme.color.text.onDark }: PlusIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export default PlusIcon;
