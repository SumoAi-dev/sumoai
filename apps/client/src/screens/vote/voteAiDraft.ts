import { VOTE_RULES, type AiQuestion } from '@sumo-ai/shared';

// AI 질문 카드를 투표 만들기 화면의 처음 값으로 바꾼다. 값은 주소(/vote/create?...)에 실어 넘긴다.
// 여기서는 칸만 채우고, 사용자가 확인하고 「투표 생성하기」를 눌러야 투표가 생긴다.

export interface VoteAiDraft {
  topic: string;
  optionTitles: string[];
  // AI 가 이 투표를 만든 이유 (누가 뭐라고 했는지)
  reason: string | null;
}

export type VoteAiDraftParams = {
  itemKey: string;
  topic: string;
  // 선택지 글 목록을 JSON 으로 바꾼 것
  options: string;
  reason: string;
};

// 서버가 받는 길이 (vote.dto.ts 의 reason)
const REASON_MAX_LENGTH = 200;

export function toVoteAiDraftParams(
  question: Pick<AiQuestion, 'itemKey' | 'question' | 'evidence' | 'options'>,
): VoteAiDraftParams {
  return {
    itemKey: question.itemKey,
    topic: question.question,
    options: JSON.stringify(question.options.map((option) => option.label)),
    reason: question.evidence,
  };
}

// 주소의 값은 비어 있거나 잘못됐을 수 있다. 주제가 없으면 null (빈 칸에서 시작한다).
// AI 는 글자 수 제한을 모르므로 서버가 거절하지 않게 잘라 넣는다.
export function parseVoteAiDraft(params: {
  topic?: string;
  options?: string;
  reason?: string;
}): VoteAiDraft | null {
  const topic = clip(params.topic ?? '', VOTE_RULES.topicMaxLength);
  if (topic === '') {
    return null;
  }
  const titles = parseTitles(params.options)
    .map((title) => clip(title, VOTE_RULES.optionTitleMaxLength))
    .filter((title) => title !== '');
  return {
    topic,
    optionTitles: [...new Set(titles)].slice(0, VOTE_RULES.maxOptionCount),
    reason: clip(params.reason ?? '', REASON_MAX_LENGTH) || null,
  };
}

function clip(text: string, maxLength: number): string {
  return text.trim().slice(0, maxLength).trim();
}

function parseTitles(json: string | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(json ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((title) => typeof title === 'string') : [];
  } catch {
    return [];
  }
}
