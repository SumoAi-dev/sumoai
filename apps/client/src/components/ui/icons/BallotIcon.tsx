import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface BallotIconProps {
  size?: number;
  color?: string;
}

// 투표함 (채팅방 투표 카드 머리)
function BallotIcon({ size = 14, color = theme.color.text.secondary }: BallotIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M8 12V3.5h8V12"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M3.5 12h17v6.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default BallotIcon;
