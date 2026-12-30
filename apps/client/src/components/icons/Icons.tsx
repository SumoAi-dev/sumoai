import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { theme } from '@/styles/theme';

// 시안의 SVG 를 그대로 옮긴 아이콘들. 디자인 시안 4 것은 viewBox 24, 12/22 시안 것은 시안 크기 그대로다.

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

// 아래는 12/22 수정 시안의 AI 창 아이콘. 시안 SVG 크기(viewBox)를 그대로 쓴다.

// AI 메시지를 채팅방에 보내기 (되돌아 나가는 화살표가 붙은 네모)
export function ShareToChatIcon({ size = 16, color = theme.color.text.placeholder }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 3.33333H12C12.3536 3.33333 12.6928 3.47381 12.9428 3.72386C13.1929 3.97391 13.3333 4.31304 13.3333 4.66667V12C13.3333 12.3536 13.1929 12.6928 12.9428 12.9428C12.6928 13.1929 12.3536 13.3333 12 13.3333H4.66667C4.31304 13.3333 3.97391 13.1929 3.72386 12.9428C3.47381 12.6928 3.33333 12.3536 3.33333 12V8.66667"
        stroke={color}
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M8.66667 8.66667C8.66667 5.66667 6.66667 4 3.33333 4"
        stroke={color}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <Path
        d="M5.33333 2L3 4L5.33333 6"
        stroke={color}
        strokeWidth={1.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// 세 줄 요약 펼치기(down) · 접기(up)
export function DoubleChevronIcon({
  size = 20,
  color = theme.color.brand.primary,
  direction,
}: IconProps & { direction: 'up' | 'down' }) {
  const d =
    direction === 'up'
      ? 'M5 10L10 5L15 10M5 15.8333L10 10.8333L15 15.8333'
      : 'M5 4.16667L10 9.16667L15 4.16667M5 10L10 15L15 10';
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d={d}
        stroke={color}
        strokeWidth={1.83333}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// AI 의견(자판 자리) 접기
export function ChevronDownIcon({ size = 18, color = theme.color.brand.primary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path
        d="M3.75 6.75L9 12L14.25 6.75"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// 동그라미 안 느낌표 (AI 정리 실패 알림)
export function AlertCircleIcon({ size = 16, color = theme.color.status.error }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M14 8C14 11.3137 11.3137 14 8 14C4.68629 14 2 11.3137 2 8C2 4.68629 4.68629 2 8 2C11.3137 2 14 4.68629 14 8Z"
        stroke={color}
        strokeWidth={1.33333}
      />
      <Path d="M8 5V8.66667" stroke={color} strokeWidth={1.33333} strokeLinecap="round" />
      <Path
        d="M8 11.6667C8.44183 11.6667 8.8 11.3085 8.8 10.8667C8.8 10.4248 8.44183 10.0667 8 10.0667C7.55817 10.0667 7.2 10.4248 7.2 10.8667C7.2 11.3085 7.55817 11.6667 8 11.6667Z"
        fill={color}
      />
    </Svg>
  );
}
