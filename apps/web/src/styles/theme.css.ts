import { createGlobalTheme } from '@vanilla-extract/css';

// Sumo_AI 시안의 파스텔 보라 팔레트. 컴포넌트에서는 vars.color.primary 처럼 쓴다.
export const vars = createGlobalTheme(':root', {
  color: {
    bg: '#f7f5ff',
    surface: '#ffffff',
    surfaceSoft: '#f1edff',
    line: '#e4def7',
    ink: '#211d33',
    sub: '#6a6485',
    primary: '#6f5bd9',
    onPrimary: '#ffffff',
    primarySoft: '#ebe6ff',
    primaryText: '#4e3db5',
    mint: '#1f7a55',
    mintSoft: '#e1f5ec',
    danger: '#b3261e',
  },
  radius: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    full: '999px',
  },
  space: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    xxl: '32px',
  },
  font: {
    body: '"Pretendard Variable", Pretendard, system-ui, sans-serif',
  },
});
