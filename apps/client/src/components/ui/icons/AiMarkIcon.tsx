import Svg, { Circle, Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface AiMarkIconProps {
  size?: number;
  color?: string;
}

// AI 표시 (동그라미 + 점 + 꼬리)
function AiMarkIcon({ size = 16, color = theme.color.brand.primary }: AiMarkIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={10.4} r={7.5} fill="none" stroke={color} strokeWidth={2.6} />
      <Circle cx={12} cy={10.4} r={4.1} fill={color} />
      <Path d="M10.1 17.4h3.8l-.75 4.2h-2.3z" fill={color} />
    </Svg>
  );
}

export default AiMarkIcon;
