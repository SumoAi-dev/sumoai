export interface TermsArticle {
  title: string;
  body: string;
}

export interface Terms {
  effectiveDate: string;
  articles: TermsArticle[];
}

// 시안의 약관 글을 그대로 옮겼다.
// TODO(백엔드): 약관 문서 받아오기
export const TERMS_MOCK: Terms = {
  effectiveDate: '시행일 2026년 12월 1일',
  articles: [
    {
      title: '제1조 목적',
      body: '이 약관은 SUMO_AI(이하 "서비스")를 이용할 때 서비스와 이용자 사이의 권리, 의무, 책임을 정해요.',
    },
    {
      title: '제2조 서비스 내용',
      body: '서비스는 여러 사람이 함께 쓰는 단체 채팅방과, 그 대화를 돕는 AI 사회자를 제공해요. AI 사회자는 대화를 정리하고, 정할 것을 질문하고, 필요하면 투표를 만들어요.',
    },
    {
      title: '제3조 가입과 로그인',
      body: '이용자는 Google 계정으로 로그인해 서비스를 이용해요. 로그인할 때 Google에서 이름과 프로필 사진을 받아 와요.',
    },
    {
      title: '제4조 AI가 대화를 읽는 범위',
      body: 'AI가 들어 있는 채팅방에서는 AI가 그 방의 메시지를 읽고 정리해요. AI와 1:1로 나눈 대화는 본인만 볼 수 있어요. AI의 정리와 제안은 참고용이며, 최종 결정은 채팅방의 사람들이 해요.',
    },
    {
      title: '제5조 이용자의 의무',
      body: '다른 사람의 계정을 쓰거나, 욕설 · 광고 · 불법 정보를 올리거나, 서비스 운영을 방해해서는 안 돼요.',
    },
    {
      title: '제6조 서비스 변경과 중단',
      body: '서비스는 더 나은 기능을 위해 내용을 바꾸거나, 점검 등으로 잠시 멈출 수 있어요. 중요한 변경은 미리 알려 드려요.',
    },
    {
      title: '제7조 약관 변경',
      body: '약관을 바꿀 때는 시행 7일 전에 앱 안에서 알려 드려요. 바뀐 약관에 동의하지 않으면 이용을 멈출 수 있어요.',
    },
  ],
};
