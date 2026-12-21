import type { TextStyle } from 'react-native';

// 시안이 바뀌면 Figma 이름과 같은 자리를 고친다. 예) brand/primary → theme.color.brand.primary
// 화면에서는 StyleSheet.create 안에서 { ...theme.typography.body15, color: theme.color.text.primary } 처럼 쓴다.

// 이름은 _layout.tsx 의 useFonts 에 넘기는 키와 같아야 한다.
export const FONT_FAMILY = {
  regular: 'IBMPlexSansKR_400Regular',
  medium: 'IBMPlexSansKR_500Medium',
  semiBold: 'IBMPlexSansKR_600SemiBold',
} as const;

type FontWeightName = keyof typeof FONT_FAMILY;

function textStyle(
  weight: FontWeightName,
  fontSize: number,
  lineHeightPercent: number,
  letterSpacing = 0,
): TextStyle {
  return {
    fontFamily: FONT_FAMILY[weight],
    fontSize,
    lineHeight: Math.round(fontSize * lineHeightPercent) / 100,
    letterSpacing,
  };
}

export const theme = {
  color: {
    brand: {
      primary: '#2f5bea',
      primarySoft: '#f5f8ff',
      primaryTint: '#eef2fd',
      primaryBorder: '#c9d6fa',
      primaryLine: '#e3e9fb',
    },
    text: {
      primary: '#111113',
      secondary: '#4a4a52',
      tertiary: '#6b6b73',
      placeholder: '#8e8e96',
      onDark: '#ffffff',
    },
    bg: {
      surface: '#ffffff',
      subtle: '#fafafb',
      neutral: '#f5f5f7',
      muted: '#f0f0f2',
    },
    border: {
      default: '#dadadf',
      subtle: '#e6e6e9',
      divider: '#f0f0f2',
    },
    icon: {
      muted: '#bdbdc4',
    },
    // 시안 토큰 밖 값. 막대 그래프의 빈 부분
    chart: {
      track: '#ececef',
    },
    // 체크 안 된 동그라미 테두리 (약관 동의)
    check: {
      offBorder: '#cfcfd4',
    },
    status: {
      error: '#b0361a',
    },
  },
  // 이름 규칙: Figma 스타일 이름 + 굵기. Regular 는 굵기를 생략한다. 예) Body/15 Medium → body15Medium
  typography: {
    display32: textStyle('semiBold', 32, 130, -0.64),
    display28: textStyle('semiBold', 28, 130, -0.56),
    title24: textStyle('semiBold', 24, 140, -0.5),
    title22: textStyle('semiBold', 22, 135, -0.44),
    title20: textStyle('semiBold', 20, 140),
    title18: textStyle('semiBold', 18, 140),
    title17: textStyle('semiBold', 17, 140),
    body18: textStyle('regular', 18, 140),
    body16Medium: textStyle('medium', 16, 145),
    body16SemiBold: textStyle('semiBold', 16, 145),
    body15: textStyle('regular', 15, 155),
    body15Medium: textStyle('medium', 15, 150),
    body15SemiBold: textStyle('semiBold', 15, 150),
    body14: textStyle('regular', 14, 155),
    body14Medium: textStyle('medium', 14, 150),
    body14SemiBold: textStyle('semiBold', 14, 150),
    caption13: textStyle('regular', 13, 150),
    caption13Medium: textStyle('medium', 13, 150),
    small12: textStyle('regular', 12, 145),
    small12Medium: textStyle('medium', 12, 145),
    tiny11: textStyle('regular', 11, 140),
    tiny11Medium: textStyle('medium', 11, 140),
    tiny11SemiBold: textStyle('semiBold', 11, 140),
    tiny10: textStyle('regular', 10, 140),
  },
  radius: { sm: 8, md: 12, lg: 16, full: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
} as const;
