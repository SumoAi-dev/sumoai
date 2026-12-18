// 개발용 /ai-preview 목록. 키는 /ai-preview/[screen] 의 screen 값이다.
export const PREVIEW_SCREENS = {
  'chat-suggest': '채팅방 · AI 의견 시트 (AI 제안 모두 보기)',
  'chat-summarizing': '채팅방 · AI 정리 중',
  'ai-question': 'AI · 추가 질문 카드',
  'ai-chat': 'AI · 의견 나누기',
  'ai-suggestions': 'AI · 추가 의견 펼침',
  'ai-thinking': 'AI · 생각 중',
  'ai-all-set': 'AI · 모두 정함 · 확정해서 공유',
  'ai-share': 'AI · 채팅방에 보내기',
  'ai-empty': '빈 화면 · AI',
  summary: '요약 (전체 정리 · 사람별 요약)',
  'summary-empty': '빈 화면 · 요약',
  error: '오류 · AI 정리 실패',
} as const;

export type PreviewScreen = keyof typeof PREVIEW_SCREENS;
