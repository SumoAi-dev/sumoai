import Svg, { Path, Rect } from 'react-native-svg';
import { theme } from '@/styles/theme';

interface ReportIconProps {
  size?: number;
  color?: string;
}

// 신고 (경광등 모양)
function ReportIcon({ size = 16, color = theme.color.text.placeholder }: ReportIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M7 17v-5a5 5 0 0 1 10 0v5"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Rect
        x={5}
        y={17}
        width={14}
        height={3.2}
        rx={1}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
      <Path
        d="M12 2.8v2M4.6 6l1.4 1.4M19.4 6L18 7.4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export default ReportIcon;
