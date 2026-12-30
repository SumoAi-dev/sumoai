import type { VoteDetailResponse } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';
import {
  applyEditMode,
  buildUpdateBody,
  createEmptyOption,
  getEditMode,
  getTooManyOptionsError,
  isSameAsRequest,
  mergeLatestVote,
  toDraft as toSavedDraft,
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
    closedAt: null,
    closeReason: null,
    createdBy: { userId: '3', name: '재영' },
    createdAt: '2027-01-09T05:11:00.000Z',
    votedCount: 0,
    memberCount: 4,
    canEdit: true,
    canClose: true,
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
  return { ...toSavedDraft(vote), ...changes };
}

describe('isSameAsRequest', () => {
  const body = {
    clientMessageId: '7d3b1f0e-5c1a-4d53-9a53-0d1f6c1f2a11',
    topic: '교토는 며칠째에 갈까요?',
    options: [{ title: '2일차' }, { title: '3일차' }],
    isMultipleChoice: false,
    deadline: DEADLINE,
  };

  it('보낸 내용 그대로면 true', () => {
    expect(isSameAsRequest(createVote(), body)).toBe(true);
  });

  it.each([
    ['주제', { topic: '새 주제' }],
    ['방식', { isMultipleChoice: true }],
    ['마감', { deadline: LATER.toISOString() }],
    ['선택지 이름', { options: [{ title: '2일차' }, { title: '4일차' }] }],
    ['선택지 개수', { options: [{ title: '2일차' }, { title: '3일차' }, { title: '4일차' }] }],
  ])('%s 이(가) 다르면 false', (_name, changes) => {
    expect(isSameAsRequest(createVote(), { ...body, ...changes })).toBe(false);
  });
});

const newOption = (text: string) => ({ ...createEmptyOption(), text });
const texts = (draft: VoteDraft) => draft.options.map((option) => option.text);

const createOptions = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: String(index + 1),
    title: `${index + 1}번`,
    description: '',
    voteCount: 0,
  }));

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

describe('mergeLatestVote: 수정하는 사이 다른 기기에서 투표를 고쳤을 때', () => {
  const first = { id: '6', title: '2일차', description: '유니버설 다음 날', voteCount: 0 };
  const second = { id: '7', title: '3일차', description: '', voteCount: 0 };
  const added = { id: '8', title: '4일차', description: '', voteCount: 0 };
  const before = createVote({ options: [first, second] });

  it('내가 바꾼 게 없으면 새 투표 그대로이고, 저장할 것도 없다', () => {
    const latest = createVote({
      topic: '새 주제',
      options: [first, { ...second, title: '셋째 날' }, added],
      isMultipleChoice: true,
      deadline: LATER.toISOString(),
    });
    const merged = mergeLatestVote(before, latest, toDraft(before));
    expect(merged).toEqual(toDraft(latest));
    expect(buildUpdateBody(latest, merged)).toBeNull();
  });

  it('내가 바꾼 칸만 보내고, 다른 기기에서 더한 선택지와 바꾼 주제는 지킨다', () => {
    const latest = createVote({ topic: '새 주제', options: [first, second, added] });
    const input = toDraft(before, {
      options: [
        ...toFormOptions(before).map((option) =>
          option.savedId === '7' ? { ...option, text: '마지막 날' } : option,
        ),
        newOption('5일차'),
      ],
    });
    expect(buildUpdateBody(latest, mergeLatestVote(before, latest, input))).toEqual({
      options: [
        { id: '6', title: '2일차', description: '유니버설 다음 날' },
        { id: '7', title: '마지막 날', description: '' },
        { id: '8', title: '4일차', description: '' },
        { title: '5일차', description: '' },
      ],
    });
  });

  it('내가 지운 선택지는 되살리지 않고, 다른 기기에서 지운 선택지는 같이 뺀다', () => {
    const start = createVote({ options: [first, second, added] });
    const latest = createVote({ options: [first, added] });
    const input = toDraft(start, { options: toFormOptions(start).slice(1) });
    expect(texts(mergeLatestVote(start, latest, input))).toEqual(['4일차']);
  });

  it('다른 기기에서 지운 선택지라도 내가 고치던 칸이면 새 선택지로 남긴다', () => {
    const start = createVote({ options: [first, second, added] });
    const latest = createVote({ options: [first, second] });
    const input = toDraft(start, {
      options: toFormOptions(start).map((option) =>
        option.savedId === '8' ? { ...option, text: '5일차' } : option,
      ),
    });
    expect(buildUpdateBody(latest, mergeLatestVote(start, latest, input))?.options?.[2]).toEqual({
      title: '5일차',
      description: '',
    });
  });

  it('내가 더한 선택지가 저장돼 돌아오면 두 번 나오지 않는다', () => {
    const latest = createVote({ options: [first, second, added] });
    const input = toDraft(before, { options: [...toFormOptions(before), newOption('4일차 ')] });
    expect(texts(mergeLatestVote(before, latest, input))).toEqual(['2일차', '3일차', '4일차']);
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

describe('합친 선택지가 최대 개수를 넘을 때', () => {
  const before = createVote({ options: createOptions(4) });

  it('다른 기기와 함께 더해 6개가 되면, 투표가 시작됐어도 내 선택지를 남기고 알려 준다', () => {
    const input = toDraft(before, { options: [...toFormOptions(before), newOption('내것')] });
    for (const votedCount of [0, 1]) {
      const latest = createVote({ options: createOptions(5), votedCount });
      const merged = mergeLatestVote(before, latest, input);
      const draft = applyEditMode(latest, merged, getEditMode(latest));

      expect(texts(draft)).toEqual(['1번', '2번', '3번', '4번', '5번', '내것']);
      expect(getTooManyOptionsError(draft.options)).toBe(
        '선택지는 5개까지예요. 1개를 지워 주세요.',
      );
    }
  });

  it('하나를 지우고 둘을 더하는 사이 누가 투표해도, 더한 선택지를 모두 남긴다', () => {
    const input = toDraft(before, {
      options: [...toFormOptions(before).slice(1), newOption('A'), newOption('B')],
    });
    const latest = createVote({ options: createOptions(4), votedCount: 1 });
    const draft = applyEditMode(latest, input, 'limited');
    expect(texts(draft)).toEqual(['1번', '2번', '3번', '4번', 'A', 'B']);
  });

  it('빈 칸은 세지 않는다', () => {
    const options = toFormOptions(createVote({ options: createOptions(5) }));
    expect(getTooManyOptionsError([...options, newOption(' ')])).toBeNull();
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
