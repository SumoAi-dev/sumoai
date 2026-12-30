import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ChatIconProps {
  size?: number;
  color?: string;
}

function ChatIcon({ size = 24, color = theme.color.text.placeholder }: ChatIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 5h16v11H9l-5 4z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default ChatIcon;
