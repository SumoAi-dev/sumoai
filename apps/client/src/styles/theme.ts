// Sumo_AI 시안의 파스텔 보라 팔레트. 화면에서는 StyleSheet.create 안에서 theme.color.primary 처럼 쓴다.
export const theme = {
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
  radius: { sm: 8, md: 12, lg: 16, full: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },
} as const;
