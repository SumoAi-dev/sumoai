// 시드에 쓰는 글 모음. 화면 목데이터(apps/client/src/mocks)와 같은 내용이 섞여 있다.

export const CONSENT_TYPES = ['age', 'terms', 'privacy', 'ai_processing', 'push'];

// 닉네임 개수만큼 사용자를 더 만든다
export const EXTRA_NICKNAMES = [
  '서연',
  '도윤',
  '하은',
  '시우',
  '지민',
  '예준',
  '수아',
  '주원',
  '다은',
  '건우',
  '유진',
  '현우',
  '소율',
  '준서',
  '채원',
  '은호',
  '나연',
  '태민',
  '가영',
  '동현',
];

// 제목 개수만큼 방을 더 만든다
export const EXTRA_ROOM_TITLES = [
  '제주도 렌트카 모임',
  '금요일 저녁 회식',
  '알고리즘 스터디',
  '엄마 생신 준비',
  '보드게임 번개',
  '캠핑 준비 방',
  '토익 스터디',
  '집들이 준비',
  '북한산 등산',
  '졸업 작품 회의',
  '강아지 산책 모임',
  '풋살 멤버 모집',
  '부산 맛집 투어',
  '결혼식 축가 연습',
  '독서 모임 1월',
  '이사 도와주기',
  '스키장 1박 2일',
  '생일 파티 준비',
  '사진 동호회',
  '러닝 크루',
  '콘서트 같이 가요',
  '동창회 준비',
  '요리 교실',
  '방탈출 원정대',
  '프로젝트 회고',
  '송년회 장소 정하기',
  '자전거 라이딩',
  '전시회 관람',
  '경주 역사 여행',
  '새해 해돋이',
];

export const LONG_ROOM_TITLE = '맨날 떠드는 방';

type DialogueLine = {
  // 말하는 순서 번호. 방 멤버에 차례대로 맞춘다. 'ai' 는 AI 가 한 말
  speaker: number | 'ai';
  text: string;
};

// 대화 묶음. 방마다 몇 개를 골라 이어 붙여서, 말이 서로 이어지게 한다.
export const DIALOGUES: DialogueLine[][] = [
  [
    { speaker: 0, text: '다들 이번 주 언제 시간 돼?' },
    { speaker: 1, text: '나는 토요일 오후 괜찮아' },
    { speaker: 2, text: '토요일은 좀 늦게 끝나서 6시 이후면 가능!' },
    { speaker: 0, text: '그럼 토요일 7시로 할까?' },
    { speaker: 1, text: '좋아 👍' },
  ],
  [
    { speaker: 1, text: '장소는 어디가 좋을까?' },
    { speaker: 0, text: '역이랑 가까운 데면 좋겠어' },
    { speaker: 2, text: '강남이나 홍대 어때' },
    { speaker: 1, text: '난 홍대 한 표' },
    { speaker: 'ai', text: '장소 의견이 강남과 홍대로 나뉘었어요. 투표로 정해 볼까요?' },
  ],
  [
    { speaker: 0, text: '예산은 얼마 정도 생각해?' },
    { speaker: 1, text: '1인 3만 원이면 넉넉하지 않을까' },
    { speaker: 2, text: '나도 그 정도가 딱 좋아' },
    { speaker: 0, text: '오케이 그럼 3만 원으로 잡을게' },
  ],
  [
    { speaker: 2, text: '준비물 뭐 필요해?' },
    { speaker: 0, text: '내가 간식 챙길게' },
    { speaker: 1, text: '그럼 나는 음료수!' },
    { speaker: 2, text: '난 돗자리랑 보조 배터리 가져갈게' },
    { speaker: 'ai', text: '간식, 음료수, 돗자리와 보조 배터리까지 담당이 모두 정해졌어요.' },
  ],
  [
    { speaker: 1, text: '비 온다는데 어떡하지' },
    { speaker: 0, text: '헐 진짜? 몇 시부터?' },
    { speaker: 1, text: '오후 3시부터래' },
    { speaker: 2, text: '그럼 실내로 바꾸는 건 어때' },
    { speaker: 0, text: '그게 낫겠다' },
  ],
  [
    { speaker: 0, text: '나 조금 늦을 것 같아 ㅠㅠ' },
    { speaker: 2, text: '얼마나?' },
    { speaker: 0, text: '한 20분 정도?' },
    { speaker: 1, text: '괜찮아 천천히 와' },
  ],
  [
    { speaker: 2, text: '예약은 누가 할래?' },
    { speaker: 1, text: '내가 할게. 몇 명으로 하면 돼?' },
    { speaker: 0, text: '일단 우리 다 가는 걸로!' },
    { speaker: 1, text: '예약 완료했어' },
    { speaker: 2, text: '고마워 최고다' },
  ],
  [
    { speaker: 0, text: '점심 뭐 먹을까' },
    { speaker: 1, text: '국밥' },
    { speaker: 2, text: '파스타' },
    { speaker: 0, text: '둘이 너무 다른데 ㅋㅋㅋ' },
    { speaker: 'ai', text: '국밥과 파스타로 의견이 갈렸어요. 둘 다 있는 푸드코트는 어떨까요?' },
  ],
  [
    { speaker: 1, text: '저번에 찍은 사진 올려 줄 사람' },
    { speaker: 2, text: '나 오늘 밤에 정리해서 올릴게' },
    { speaker: 1, text: '고마워!!' },
  ],
  [
    { speaker: 0, text: '차는 몇 대 필요해?' },
    { speaker: 1, text: '한 대면 될 것 같은데' },
    { speaker: 2, text: '짐이 많아서 두 대가 편할 수도 있어' },
    { speaker: 0, text: '그럼 내 차도 가져갈게' },
  ],
];

type VoteTemplate = {
  title: string;
  options: { label: string; description?: string }[];
  isMultiSelect: boolean;
};

export const VOTE_TEMPLATES: VoteTemplate[] = [
  {
    title: '어디서 만날까요?',
    options: [
      { label: '강남', description: '모두 30분 안에 올 수 있어요' },
      { label: '홍대', description: '놀 거리가 많아요' },
    ],
    isMultiSelect: false,
  },
  {
    title: '가능한 날을 모두 골라 주세요',
    options: [{ label: '금요일 저녁' }, { label: '토요일 오후' }, { label: '일요일 오후' }],
    isMultiSelect: true,
  },
  {
    title: '메뉴는 무엇으로 할까요?',
    options: [{ label: '고기' }, { label: '파스타' }, { label: '회' }, { label: '치킨' }],
    isMultiSelect: false,
  },
];

export const KUROMON_QUESTION = {
  id: 'kuromon',
  type: 'choice',
  chip: '구로몬 시장은 언제?',
  question: '구로몬 시장은 언제 갈까요?',
  evidence: '민지님은 “첫날 저녁”, 수환님은 “마지막 날 아침”이라고 했어요',
  options: [
    { label: '1일차 저녁', description: '도착하고 바로' },
    { label: '4일차 아침', description: '공항 가기 전에' },
  ],
};

export const TRIP_SUMMARY = {
  lines: [
    '1월 셋째 주에 오사카 3박 4일로 가요',
    '유니버설은 1일차, 교토·예산은 미정이에요',
    '항공권은 재영, 사진은 수환이 맡아요',
  ],
  questions: [
    KUROMON_QUESTION,
    {
      id: 'kyoto',
      type: 'choice',
      chip: '교토 하루 넣을까요?',
      question: '교토를 하루 넣을까요?',
      evidence: '수환님이 “교토 하루는 꼭”이라고 했어요',
      options: [
        { label: '하루 넣기', description: '3일차에 다녀와요' },
        { label: '안 넣기', description: '오사카에만 있어요' },
      ],
    },
    {
      id: 'budget',
      type: 'choice',
      chip: '예산은 얼마로?',
      question: '예산은 1인 얼마로 정할까요?',
      evidence: '지우님이 “예산만 너무 안 높으면”이라고 했어요',
      options: [
        { label: '80만 원 안쪽', description: '항공 · 숙소 · 유니버설 포함' },
        { label: '100만 원 안쪽', description: '쇼핑 · 먹방 여유 있게' },
      ],
    },
  ],
  suggestions: [
    { action: 'summarize', chip: '방금 대화 정리하기', text: '방금 대화를 정리해 줘' },
    {
      action: 'create_vote',
      chip: '유니버설 날짜 투표로',
      text: '유니버설 날짜를 투표로 만들어 줘',
    },
  ],
};

// 일본 여행 방에서 재영만 보는 AI 대화. 마지막은 아직 답하지 않은 질문 카드
export const TRIP_AI_MESSAGES = [
  {
    role: 'ai',
    type: 'text',
    content:
      '대화를 정리했어요. 아직 **예산**과 **교토 일정**이 정해지지 않았어요. 어떤 것부터 이야기해 볼까요?',
    payload: null,
  },
  { role: 'user', type: 'text', content: '예산은 1인 얼마 정도면 될까?', payload: null },
  {
    role: 'ai',
    type: 'text',
    content:
      '오사카 3박 4일이면 항공 30만 · 숙소 25만 · 유니버설 12만 원쯤이에요. **1인 80만 원 안쪽**이면 넉넉하고, 교토를 넣어도 교통비 2만 원 정도만 늘어요.',
    payload: null,
  },
  { role: 'ai', type: 'question', content: null, payload: { ...KUROMON_QUESTION, answer: null } },
] as const;

type SummaryTemplate = {
  lines: string[];
  questions: {
    id: string;
    type: string;
    chip: string;
    question: string;
    evidence: string;
    options: { label: string; description: string }[];
  }[];
  suggestions: { action: string; chip: string; text: string }[];
};

// 무작위로 채운 방의 정리본
export const SUMMARY_TEMPLATES: SummaryTemplate[] = [
  {
    lines: [
      '토요일 저녁 7시에 만나요',
      '장소는 강남과 홍대 중에 고민 중이에요',
      '예산은 1인 3만 원이에요',
    ],
    questions: [
      {
        id: 'place',
        type: 'choice',
        chip: '어디서 만날까요?',
        question: '강남과 홍대 중 어디서 만날까요?',
        evidence: '강남과 홍대가 함께 나왔고 아직 정해지지 않았어요',
        options: [
          { label: '강남', description: '교통이 편해요' },
          { label: '홍대', description: '놀 거리가 많아요' },
        ],
      },
    ],
    suggestions: [{ action: 'create_vote', chip: '장소 투표로', text: '장소를 투표로 만들어 줘' }],
  },
  {
    lines: ['준비물은 셋이 나눠서 챙겨요', '예약은 끝났어요', '비가 오면 실내로 바꿔요'],
    questions: [],
    suggestions: [
      { action: 'summarize', chip: '방금 대화 정리하기', text: '방금 대화를 정리해 줘' },
    ],
  },
  {
    lines: ['차는 두 대로 가요', '점심 메뉴는 아직 못 정했어요', '사진은 모임 뒤에 올려요'],
    questions: [
      {
        id: 'lunch',
        type: 'choice',
        chip: '점심은 뭐 먹을까요?',
        question: '점심 메뉴는 무엇으로 할까요?',
        evidence: '국밥과 파스타로 의견이 갈렸어요',
        options: [
          { label: '국밥', description: '빨리 먹을 수 있어요' },
          { label: '파스타', description: '분위기가 좋아요' },
        ],
      },
      {
        id: 'departure',
        type: 'choice',
        chip: '몇 시에 출발할까요?',
        question: '몇 시에 출발할까요?',
        evidence: '출발 시각은 아직 아무도 말하지 않았어요',
        options: [
          { label: '오전 9시', description: '여유롭게 도착해요' },
          { label: '오전 11시', description: '늦잠을 잘 수 있어요' },
        ],
      },
    ],
    suggestions: [
      { action: 'create_vote', chip: '점심 투표로', text: '점심 메뉴를 투표로 만들어 줘' },
    ],
  },
];

type AiChatLine = {
  role: 'user' | 'ai';
  type: 'text' | 'question' | 'confirm';
  content: string | null;
  payload: Record<string, string | string[] | { label: string }[] | null> | null;
};

// 나만 보는 AI 대화 묶음
export const AI_CHATS: AiChatLine[][] = [
  [
    { role: 'user', type: 'text', content: '지금까지 정해진 거 알려 줘', payload: null },
    {
      role: 'ai',
      type: 'text',
      content: '**토요일 저녁 7시**와 **1인 3만 원**이 정해졌어요. 장소만 정하면 돼요.',
      payload: null,
    },
    // 이미 답한 질문 카드
    {
      role: 'ai',
      type: 'question',
      content: null,
      payload: {
        id: 'place',
        type: 'choice',
        question: '강남과 홍대 중 어디가 좋으세요?',
        options: [{ label: '강남' }, { label: '홍대' }],
        answer: '홍대',
      },
    },
    { role: 'ai', type: 'text', content: '홍대로 기억해 둘게요.', payload: null },
  ],
  [
    { role: 'user', type: 'text', content: '비 오면 갈 만한 곳 추천해 줘', payload: null },
    {
      role: 'ai',
      type: 'text',
      content: '실내라면 보드게임 카페나 전시회가 좋아요. 여럿이 가기엔 보드게임 카페가 편해요.',
      payload: null,
    },
  ],
  [
    { role: 'user', type: 'text', content: '이제 다 정해진 것 같은데?', payload: null },
    {
      role: 'ai',
      type: 'confirm',
      content: '모두 정해졌어요. 이대로 확정할까요?',
      payload: {
        lines: ['준비물은 셋이 나눠서 챙겨요', '예약은 끝났어요', '비가 오면 실내로 바꿔요'],
      },
    },
  ],
  [
    { role: 'user', type: 'text', content: '내가 맡은 일이 뭐였지?', payload: null },
    { role: 'ai', type: 'text', content: '간식 준비를 맡으셨어요.', payload: null },
    { role: 'user', type: 'text', content: '몇 명 분 사면 돼?', payload: null },
    { role: 'ai', type: 'text', content: '방에 있는 사람 수만큼이면 충분해요.', payload: null },
  ],
];

export const CONFIRMATION_LINES = [
  ['토요일 저녁 7시에 만나요', '장소는 홍대예요', '예산은 1인 3만 원이에요'],
  ['준비물은 셋이 나눠서 챙겨요', '예약은 끝났어요', '비가 오면 실내로 바꿔요'],
  ['점심은 파스타로 먹어요', '차는 두 대로 가요', '사진은 모임 뒤에 올려요'],
];
