import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import AiChatTab from '@/components/ai/AiChatTab';
import AiPanel, { type AiPanelTab } from '@/components/ai/AiPanel';
import AiShareDialog from '@/components/ai/AiShareDialog';
import AiSummaryTab from '@/components/ai/AiSummaryTab';
import type { AiChatMessage } from '@/components/ai/AiChatTab';
import type { Summary } from '@/components/ai/AiSummaryTab';

// 개발용 AI 패널 미리보기. 첫 화면(/)의 개발용 바로가기에서 연다.
// 채팅 화면이 생기면 이 조립은 그쪽으로 옮긴다.
const summary: Summary = {
  version: 4,
  status: 'idle',
  analyzedAt: '2026-12-17T05:06:00Z',
  messageCount: 14,
  memberCount: 4,
  pendingMessageCount: 6,
  decided: [
    { key: 'when', label: '언제', value: '1월 셋째 주 · 3박 4일' },
    { key: 'where', label: '어디', value: '오사카' },
    { key: 'universal', label: '유니버설', value: '유니버설 가기' },
  ],
  open: [
    {
      id: 'q1',
      label: '유니버설 날짜',
      chip: '유니버설 날짜 투표로',
      question: '유니버설은 며칠째에 갈까요?',
      reason: '민지님은 금요일, 수환님은 토요일로 갈렸어요',
      evidence: '민지님은 “평일이 덜 붐벼”, 수환님은 “원래 계획대로 토요일”이라고 했어요',
      options: [
        { label: '1일차 금요일', description: '평일이라 덜 붐벼요' },
        { label: '2일차 토요일', description: '원래 계획대로' },
      ],
      status: 'open',
      voteId: null,
    },
    {
      id: 'q2',
      label: '예산 범위',
      chip: '예산은 얼마로?',
      question: '1인 예산은 얼마로 할까요?',
      reason: '지금 계획이면 1인 약 73만 원이에요',
      evidence: '지우님이 “예산만 너무 안 높으면”이라고 했어요',
      options: [
        { label: '80만 원 안쪽', description: '항공 · 숙소 · 유니버설 포함' },
        { label: '100만 원 안쪽', description: '쇼핑 · 먹방 여유 있게' },
      ],
      status: 'open',
      voteId: null,
    },
  ],
  todos: [{ member: '재영', task: '항공권 알아보기' }],
  others: ['지난 MT 사진 공유하기'],
  details: [{ label: '숙소 후보', value: '난바 쪽 · 이동이 편해서' }],
  members: [
    {
      name: '민지',
      messageCount: 4,
      summary: '1월 셋째 주 오사카 3박 4일 제안, 유니버설은 꼭',
      isMe: false,
    },
    {
      name: '수환',
      messageCount: 3,
      summary: '교토 하루 넣기 희망, 사진은 본인이 담당',
      isMe: false,
    },
    {
      name: '재영',
      messageCount: 4,
      summary: '숙소는 난바 추천, 항공권 알아보기로 함',
      isMe: true,
    },
    { name: '지우', messageCount: 3, summary: '예산이 걱정, 지난 MT 사진 얘기도 함', isMe: false },
  ],
};

const initialMessages: AiChatMessage[] = [
  {
    id: 'm1',
    kind: 'ai',
    text: '대화를 정리했어요. 아직 **예산**과 **교토 일정**이 정해지지 않았어요. 어떤 것부터 이야기해 볼까요?',
  },
  { id: 'm2', kind: 'me', text: '예산은 1인 얼마 정도면 될까?' },
  {
    id: 'm3',
    kind: 'ai',
    text: '오사카 3박 4일이면 항공 30만 · 숙소 25만 · 유니버설 12만 원쯤이에요. **1인 80만 원 안쪽**이면 넉넉하고, 교토를 넣어도 교통비 2만 원 정도만 늘어요.',
  },
];

export default function AiPreviewScreen() {
  const [tab, setTab] = useState<AiPanelTab>('ai');
  const [messages, setMessages] = useState(initialMessages);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const nextId = useRef(0);
  const replyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  const handleSend = (text: string) => {
    const id = nextId.current++;
    setMessages((current) => [
      ...current,
      { id: `me-${id}`, kind: 'me', text },
      { id: 'thinking', kind: 'thinking' },
    ]);
    replyTimer.current = setTimeout(() => {
      setMessages((current) =>
        current.map((message) =>
          message.kind === 'thinking'
            ? { id: `ai-${id}`, kind: 'ai', text: '좋아요, **그 내용**으로 정리에 반영할게요.' }
            : message,
        ),
      );
    }, 1500);
  };

  return (
    <View style={{ flex: 1 }}>
      <AiPanel tab={tab} onChangeTab={setTab} onClose={() => setTab('ai')}>
        {tab === 'ai' ? (
          <AiChatTab
            summary={summary}
            messages={messages}
            onOpenSummary={() => setTab('summary')}
            onSend={handleSend}
            onAskAbout={(openItemId) =>
              setMessages((current) => [
                ...current,
                { id: `q-${openItemId}`, kind: 'question', openItemId },
              ])
            }
            onAnswer={() => undefined}
            onAskVote={() => undefined}
            onSkip={() => undefined}
            onChangeDecided={() => undefined}
            onConfirm={() => setIsShareOpen(true)}
          />
        ) : (
          <AiSummaryTab summary={summary} onSummarize={() => setTab('ai')} />
        )}
      </AiPanel>
      <AiShareDialog
        isVisible={isShareOpen}
        roomName="일본 여행 방"
        memberCount={4}
        authorName="재영"
        headline="예산은 **1인 80만 원 안쪽**으로 하면 어때?"
        bullets={[
          '항공 30만 · 숙소 25만 · 유니버설 12만',
          '교토를 넣어도 교통비 2만 원 정도만 늘어요',
        ]}
        onEdit={() => setIsShareOpen(false)}
        onCancel={() => setIsShareOpen(false)}
        onConfirm={() => setIsShareOpen(false)}
      />
    </View>
  );
}
