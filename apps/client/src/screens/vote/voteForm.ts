import {
  VOTE_RULES,
  type UpdateVoteRequest,
  type VoteDetailResponse,
  type VoteOptionInput,
} from '@sumo-ai/shared';
import { ERROR_MESSAGES } from '@/constants/errorMessages';

// 투표 만들기 · 수정 화면의 입력값과 계산. React 를 쓰지 않는 순수 함수만 둔다.

// ai: AI 가 채운 칸 (연파랑) · new: 직접 쓰는 칸 (흰색) · locked: 투표가 시작돼 못 바꾸는 칸 (회색)
export type VoteFieldTone = 'ai' | 'new' | 'locked';

export interface VoteFormOption {
  // 화면에서 칸을 구분하는 값. 서버에 저장된 선택지면 서버 id 와 같다.
  key: string;
  // 서버에 저장된 선택지의 id. 새로 더한 칸이면 null
  savedId: string | null;
  text: string;
  // 화면에 칸이 없는 설명. 수정할 때 지워지지 않게 그대로 돌려보낸다.
  description: string;
}

export interface VoteDraft {
  topic: string;
  options: VoteFormOption[];
  isMultipleChoice: boolean;
  deadline: Date;
}

export interface VoteFormErrors {
  topic: string | null;
  options: string | null;
}

export const NO_FORM_ERRORS: VoteFormErrors = { topic: null, options: null };

let nextOptionNumber = 0;

export function createEmptyOption(): VoteFormOption {
  nextOptionNumber += 1;
  return { key: `new-${nextOptionNumber}`, savedId: null, text: '', description: '' };
}

export function toFormOptions(vote: VoteDetailResponse): VoteFormOption[] {
  return vote.options.map((option) => ({
    key: option.id,
    savedId: option.id,
    text: option.title,
    description: option.description,
  }));
}

function isFilled(option: VoteFormOption): boolean {
  return option.text.trim() !== '';
}

// 빈 칸은 세지도 보내지도 않는다
export function toOptionInputs(
  options: readonly VoteFormOption[],
): (VoteOptionInput & { id?: string })[] {
  return options.filter(isFilled).map((option) => ({
    ...(option.savedId === null ? {} : { id: option.savedId }),
    title: option.text.trim(),
    description: option.description,
  }));
}

export function validateDraft(draft: Pick<VoteDraft, 'topic' | 'options'>): VoteFormErrors {
  return {
    topic: draft.topic.trim() === '' ? ERROR_MESSAGES.voteTopicEmpty : null,
    options:
      draft.options.filter(isFilled).length < VOTE_RULES.minOptionCount
        ? ERROR_MESSAGES.voteOptionsTooFew
        : null,
  };
}

export type VoteEditMode = 'full' | 'limited';

// 아무도 투표하지 않았으면 전부, 한 명이라도 투표했으면 선택지 추가 · 마감 연장만 (시안 4)
export function getEditMode(vote: Pick<VoteDetailResponse, 'votedCount'>): VoteEditMode {
  return vote.votedCount === 0 ? 'full' : 'limited';
}

// 화면에 보여 주고 저장할 값. limited 면 잠긴 칸은 서버 값으로 되돌리고,
// 새로 더한 선택지와 늘린 마감만 남긴다. 수정하는 사이 누가 투표해 full → limited 로 바뀌어도
// 이 계산만 다시 하면 되므로 입력하던 값을 잃지 않는다.
export function applyEditMode(
  vote: VoteDetailResponse,
  draft: VoteDraft,
  mode: VoteEditMode,
): VoteDraft {
  if (mode === 'full') {
    return draft;
  }
  const savedDeadline = new Date(vote.deadline);
  return {
    topic: vote.topic,
    options: [
      ...toFormOptions(vote),
      ...draft.options.filter((option) => option.savedId === null),
    ].slice(0, Math.max(VOTE_RULES.maxOptionCount, vote.options.length)),
    isMultipleChoice: vote.isMultipleChoice,
    deadline: draft.deadline.getTime() > savedDeadline.getTime() ? draft.deadline : savedDeadline,
  };
}

// 바뀐 칸만 담은 수정 요청. 바뀐 게 없으면 null (「수정 완료」를 끈다).
export function buildUpdateBody(
  vote: VoteDetailResponse,
  draft: VoteDraft,
): UpdateVoteRequest | null {
  const options = toOptionInputs(draft.options);
  const isOptionsChanged =
    options.length !== vote.options.length ||
    options.some((option, index) => {
      const saved = vote.options[index];
      return option.id !== saved?.id || option.title !== saved?.title;
    });
  const body: UpdateVoteRequest = {
    ...(draft.topic.trim() === vote.topic ? {} : { topic: draft.topic.trim() }),
    ...(isOptionsChanged ? { options } : {}),
    ...(draft.isMultipleChoice === vote.isMultipleChoice
      ? {}
      : { isMultipleChoice: draft.isMultipleChoice }),
    ...(draft.deadline.getTime() === new Date(vote.deadline).getTime()
      ? {}
      : { deadline: draft.deadline.toISOString() }),
  };
  return Object.keys(body).length === 0 ? null : body;
}
