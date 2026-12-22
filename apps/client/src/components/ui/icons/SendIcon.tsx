import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface SendIconProps {
  size?: number;
  color?: string;
}

function SendIcon({ size = 18, color = theme.color.text.onDark }: SendIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M18 5v7a3 3 0 0 1-3 3H6M10 11l-4 4 4 4"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default SendIcon;
