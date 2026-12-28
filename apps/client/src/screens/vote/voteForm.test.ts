import type { VoteDetailResponse } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';
import {
  applyEditMode,
  buildUpdateBody,
  createEmptyOption,
  getEditMode,
  toFormOptions,
  validateDraft,
  type VoteDraft,
} from './voteForm';

const DEADLINE = '2027-01-10T14:00:00.000Z';
const LATER = new Date('2027-01-10T17:00:00.000Z');

function createVote(changes: Partial<VoteDetailResponse> = {}): VoteDetailResponse {
  return {
    id: '1',
    roomId: '1',
    roomTitle: '일본 여행 방',
    topic: '교토는 며칠째에 갈까요?',
    isAiGenerated: false,
    reason: null,
    itemKey: null,
    isMultipleChoice: false,
    deadline: DEADLINE,
    status: 'open',
    createdBy: { userId: '3', name: '재영' },
    createdAt: '2027-01-09T05:11:00.000Z',
    votedCount: 0,
    memberCount: 4,
    canEdit: true,
    canDelete: true,
    myOptionIds: [],
    options: [
      { id: '6', title: '2일차', description: '유니버설 다음 날', voteCount: 0 },
      { id: '7', title: '3일차', description: '', voteCount: 0 },
    ],
    participants: [],
    ...changes,
  };
}

function toDraft(vote: VoteDetailResponse, changes: Partial<VoteDraft> = {}): VoteDraft {
  return {
    topic: vote.topic,
    options: toFormOptions(vote),
    isMultipleChoice: vote.isMultipleChoice,
    deadline: new Date(vote.deadline),
    ...changes,
  };
}

const newOption = (text: string) => ({ ...createEmptyOption(), text });

describe('buildUpdateBody', () => {
  it('바꾼 게 없거나 빈 선택지 칸만 더했으면 null', () => {
    const vote = createVote();
    expect(buildUpdateBody(vote, toDraft(vote))).toBeNull();
    const withBlank = toDraft(vote, { options: [...toFormOptions(vote), newOption('  ')] });
    expect(buildUpdateBody(vote, withBlank)).toBeNull();
  });

  it('바뀐 칸만 보내고, 선택지는 기존 id 와 설명을 지킨 전체 목록으로 보낸다', () => {
    const vote = createVote();
    const draft = toDraft(vote, {
      options: [...toFormOptions(vote), newOption(' 4일차 ')],
      deadline: LATER,
    });

    expect(buildUpdateBody(vote, draft)).toEqual({
      options: [
        { id: '6', title: '2일차', description: '유니버설 다음 날' },
        { id: '7', title: '3일차', description: '' },
        { title: '4일차', description: '' },
      ],
      deadline: LATER.toISOString(),
    });
  });
});

describe('applyEditMode: 수정하는 사이 누가 투표했을 때', () => {
  it('잠긴 칸은 원래 값으로 되돌리고, 새 선택지와 늘린 마감은 남긴다', () => {
    const before = createVote();
    const draft = toDraft(before, {
      topic: '바꾼 주제',
      options: [...toFormOptions(before).slice(1), newOption('4일차')],
      isMultipleChoice: true,
      deadline: LATER,
    });
    const after = createVote({ votedCount: 1 });
    expect(getEditMode(before)).toBe('full');
    expect(getEditMode(after)).toBe('limited');

    const limited = applyEditMode(after, draft, 'limited');

    expect(limited.topic).toBe(after.topic);
    expect(limited.options.map((option) => option.text)).toEqual(['2일차', '3일차', '4일차']);
    expect(limited.isMultipleChoice).toBe(false);
    expect(limited.deadline).toEqual(LATER);
  });

  it('앞당긴 마감은 원래 마감으로 되돌린다', () => {
    const vote = createVote({ votedCount: 1 });
    const earlier = toDraft(vote, { deadline: new Date('2027-01-10T10:00:00.000Z') });
    expect(applyEditMode(vote, earlier, 'limited').deadline.toISOString()).toBe(DEADLINE);
  });
});

describe('validateDraft', () => {
  it('주제가 비었거나 내용 있는 선택지가 2개보다 적으면 칸별 문구를 준다', () => {
    const errors = validateDraft({ topic: ' ', options: [newOption('A'), newOption('')] });
    expect(errors).toEqual({
      topic: '주제를 입력해 주세요',
      options: '선택지는 2개 이상 있어야 돼요',
    });
    expect(validateDraft({ topic: 'T', options: [newOption('A'), newOption('B')] })).toEqual({
      topic: null,
      options: null,
    });
  });
});
