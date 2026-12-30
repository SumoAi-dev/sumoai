import Svg, { Path } from 'react-native-svg';
import { theme } from '@/styles/theme';

// 시안의 AI 아이콘(위에서 본 모아이: 굵은 원 + 가운데 점 + 아래 꼭지). 시안 SVG(16 x 16) 그대로.
type AiMarkProps = { size?: number; color?: string };

function AiMark({ size = 18, color = theme.color.brand.primary }: AiMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M13 6.93333C13 9.69476 10.7614 11.9333 8 11.9333C5.23858 11.9333 3 9.69476 3 6.93333C3 4.17191 5.23858 1.93333 8 1.93333C10.7614 1.93333 13 4.17191 13 6.93333Z"
        stroke={color}
        strokeWidth={1.73333}
      />
      <Path
        d="M8 9.66667C9.50958 9.66667 10.7333 8.44291 10.7333 6.93333C10.7333 5.42375 9.50958 4.2 8 4.2C6.49042 4.2 5.26667 5.42375 5.26667 6.93333C5.26667 8.44291 6.49042 9.66667 8 9.66667Z"
        fill={color}
      />
      <Path d="M6.73333 11.6H9.26667L8.76667 14.4H7.23333L6.73333 11.6Z" fill={color} />
    </Svg>
  );
}

export default AiMark;
