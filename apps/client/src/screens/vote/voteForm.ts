import {
  VOTE_RULES,
  type CreateVoteRequest,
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

// 만들기 화면의 처음 선택지. 글이 최소 개수보다 적으면 빈 칸으로 채운다.
export function createOptions(titles: readonly string[]): VoteFormOption[] {
  const count = Math.max(titles.length, VOTE_RULES.minOptionCount);
  return Array.from({ length: count }, (_, index) => ({
    ...createEmptyOption(),
    text: titles[index] ?? '',
  }));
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

// 서버가 돌려준 투표가 방금 보낸 내용 그대로인지. 앞서 저장된 투표를 돌려받았으면 다를 수 있다.
export function isSameAsRequest(vote: VoteDetailResponse, body: CreateVoteRequest): boolean {
  return (
    vote.topic === body.topic &&
    vote.isMultipleChoice === body.isMultipleChoice &&
    new Date(vote.deadline).getTime() === new Date(body.deadline).getTime() &&
    vote.options.length === body.options.length &&
    vote.options.every((option, index) => option.title === body.options[index]?.title)
  );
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

// 최대 개수를 넘었으면 몇 개를 지워야 하는지 알려 준다. 빈 칸은 저장하지 않으므로 세지 않는다.
// 추가 버튼은 5개에서 막히지만, 수정하는 사이 투표가 바뀌면 합친 결과가 넘칠 수 있다.
export function getTooManyOptionsError(options: readonly VoteFormOption[]): string | null {
  const extraCount = options.filter(isFilled).length - VOTE_RULES.maxOptionCount;
  return extraCount > 0
    ? `선택지는 ${VOTE_RULES.maxOptionCount}개까지예요. ${extraCount}개를 지워 주세요.`
    : null;
}

export function toDraft(vote: VoteDetailResponse): VoteDraft {
  return {
    topic: vote.topic,
    options: toFormOptions(vote),
    isMultipleChoice: vote.isMultipleChoice,
    deadline: new Date(vote.deadline),
  };
}

// 수정하는 사이 투표가 다른 기기에서 바뀌었을 때, 새 투표에 내가 바꾼 것만 얹는다.
// before: 지금 입력값이 출발한 투표 · latest: 새로 받은 투표
// 내가 건드리지 않은 칸까지 옛 값으로 저장하면, 다른 기기에서 고친 내용이 되돌아간다.
export function mergeLatestVote(
  before: VoteDetailResponse,
  latest: VoteDetailResponse,
  input: VoteDraft,
): VoteDraft {
  const base = toDraft(before);
  const next = toDraft(latest);
  return {
    topic: input.topic === base.topic ? next.topic : input.topic,
    options: mergeOptions(base.options, next.options, input.options),
    isMultipleChoice:
      input.isMultipleChoice === base.isMultipleChoice
        ? next.isMultipleChoice
        : input.isMultipleChoice,
    deadline: input.deadline.getTime() === base.deadline.getTime() ? next.deadline : input.deadline,
  };
}

function mergeOptions(
  base: readonly VoteFormOption[],
  latest: readonly VoteFormOption[],
  input: readonly VoteFormOption[],
): VoteFormOption[] {
  const findSaved = (options: readonly VoteFormOption[], savedId: string | null) =>
    options.find((option) => option.savedId === savedId);
  const isEdited = (option: VoteFormOption) =>
    option.text !== findSaved(base, option.savedId)?.text;

  const saved = latest.flatMap((option) => {
    const mine = findSaved(input, option.savedId);
    if (mine) {
      return [isEdited(mine) ? { ...option, text: mine.text } : option];
    }
    // 내 입력에 없는 선택지: 처음부터 있었으면 내가 지운 것, 없었으면 다른 기기에서 더한 것
    return findSaved(base, option.savedId) ? [] : [option];
  });

  // 다른 기기에서 지운 선택지는 같이 뺀다. 내가 글을 고치던 칸이면 새 선택지로 남긴다.
  const added = input
    .filter((option) =>
      option.savedId === null ? true : !findSaved(latest, option.savedId) && isEdited(option),
    )
    .map((option) => ({ ...option, savedId: null }))
    // 방금 저장된 내 새 선택지, 또는 다른 기기에서 똑같이 더한 선택지가 두 번 나오지 않게 한다
    .filter(
      (option) =>
        !latest.some(
          (other) => !findSaved(base, other.savedId) && other.text === option.text.trim(),
        ),
    );

  return [...saved, ...added];
}

export type VoteEditMode = 'full' | 'limited';

// 아무도 투표하지 않았으면 전부, 한 명이라도 투표했으면 선택지 추가 · 마감 연장만 (시안 4)
export function getEditMode(vote: Pick<VoteDetailResponse, 'votedCount'>): VoteEditMode {
  return vote.votedCount === 0 ? 'full' : 'limited';
}

// 화면에 보여 주고 저장할 값. limited 면 잠긴 칸은 서버 값으로 되돌리고,
// 새로 더한 선택지와 늘린 마감만 남긴다. 최대 개수를 넘어도 자르지 않고 사용자가 고르게 한다 (getTooManyOptionsError). 수정하는 사이 누가 투표해 full → limited 로 바뀌어도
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
    options: [...toFormOptions(vote), ...draft.options.filter((option) => option.savedId === null)],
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
