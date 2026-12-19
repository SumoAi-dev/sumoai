import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { theme } from '@/styles/theme';

// 시안(디자인 시안 4)의 SVG 를 그대로 옮긴 아이콘들. viewBox 는 모두 24 기준이다.

interface IconProps {
  size?: number;
  color?: string;
}

export function BackIcon({ size = 20, color = theme.color.text.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MenuIcon({ size = 24, color = theme.color.text.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 7h16M4 12h16M4 17h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function SearchIcon({ size = 18, color = theme.color.text.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={11} cy={11} r={6.5} fill="none" stroke={color} strokeWidth={2} />
      <Path d="M16 16l4.5 4.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function ChatBubbleIcon({ size = 30, color = theme.color.text.placeholder }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"
        fill="none"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TabChatIcon({ size = 24, color = theme.color.text.primary }: IconProps) {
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

export function TabPersonIcon({ size = 24, color = theme.color.text.placeholder }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={9} r={4} fill="none" stroke={color} strokeWidth={1.8} />
      <Path
        d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
    </Svg>
  );
}

export function AddPersonIcon({ size = 30, color = theme.color.text.placeholder }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={10} cy={8} r={3.6} fill="none" stroke={color} strokeWidth={1.8} />
      <Path
        d="M3.5 19.5c.9-3.8 3.5-5.7 6.5-5.7 1.5 0 2.8.4 3.9 1.2"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path d="M18 14v6M15 17h6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function LinkIcon({
  size = 18,
  color = theme.color.text.onDark,
  strokeWidth = 2,
}: IconProps & { strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// AI 로고. 원 두 개 + 아래 꼬리 모양
export function AiIcon({ size = 16, color = theme.color.brand.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={10.4} r={7.5} fill="none" stroke={color} strokeWidth={2.6} />
      <Circle cx={12} cy={10.4} r={4.1} fill={color} />
      <Path d="M10.1 17.4h3.8l-.75 4.2h-2.3z" fill={color} />
    </Svg>
  );
}

export function SendIcon({ size = 18, color = theme.color.text.onDark }: IconProps) {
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

export function CopyIcon({ size = 16, color = theme.color.text.placeholder }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M10 3.5h5.5L20 8v9.5a1 1 0 0 1-1 1h-2"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M5 6.5h6.5L16 11v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M7 14h6M7 17.5h6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

// 경광등 모양의 신고 아이콘
export function ReportIcon({ size = 16, color = theme.color.text.placeholder }: IconProps) {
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

export function ChevronUpIcon({ size = 18, color = theme.color.brand.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 15l7-7 7 7"
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CloseIcon({ size = 14, color = theme.color.text.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function CheckIcon({ size = 16, color = '#7fa0ff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// 입력 중 AI 의견 패널이 열렸을 때, 키보드로 돌아가는 버튼 아이콘
export function KeyboardIcon({ size = 16, color = theme.color.text.onDark }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={6} cy={6} r={2} fill={color} />
      <Circle cx={12} cy={6} r={2} fill={color} />
      <Circle cx={18} cy={6} r={2} fill={color} />
      <Circle cx={6} cy={12} r={2} fill={color} />
      <Circle cx={12} cy={12} r={2} fill={color} />
      <Circle cx={18} cy={12} r={2} fill={color} />
      <Path d="M4 18h16" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

export function OfflineIcon({ size = 16, color = theme.color.status.error }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
      <Path d="M3 3l18 18" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Circle cx={12} cy={19} r={1} fill={color} />
    </Svg>
  );
}
