import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface EyeIconProps {
  // true 면 빗금 친 눈 (비밀번호가 보이는 상태에서 "숨기기")
  isCrossed?: boolean;
  size?: number;
  color?: string;
}

function EyeIcon({
  isCrossed = false,
  size = 20,
  color = theme.color.text.placeholder,
}: EyeIconProps) {
  const stroke = {
    fill: 'none',
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...stroke} />
      <Circle cx={12} cy={12} r={3} {...stroke} />
      {isCrossed ? <Path d="M4 4l16 16" {...stroke} /> : null}
    </Svg>
  );
}

export default EyeIcon;
