import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface MenuIconProps {
  size?: number;
  color?: string;
}

function MenuIcon({ size = 24, color = theme.color.text.primary }: MenuIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 7h16M4 12h16M4 17h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export default MenuIcon;
