import { describe, expect, it } from 'vitest';
import { parseVoteAiDraft, toVoteAiDraftParams } from './voteAiDraft';

describe('AI 질문으로 투표 초안 만들기', () => {
  it('질문은 주제로, 선택지 이름은 선택지로, 근거는 이유로 옮긴다', () => {
    const params = toVoteAiDraftParams({
      itemKey: 'kuromon-time',
      question: '구로몬 시장은 언제 갈까요?',
      evidence: '민지님은 “첫날 저녁”이라고 했어요',
      options: [
        { label: '1일차 저녁', description: '도착하고 바로' },
        { label: '4일차 아침', description: '공항 가기 전에' },
      ],
    });

    expect(params.itemKey).toBe('kuromon-time');
    expect(parseVoteAiDraft(params)).toEqual({
      topic: '구로몬 시장은 언제 갈까요?',
      optionTitles: ['1일차 저녁', '4일차 아침'],
      reason: '민지님은 “첫날 저녁”이라고 했어요',
    });
  });

  it('서버 제한보다 긴 글은 자르고, 같은 선택지와 빈 선택지는 뺀다', () => {
    const draft = parseVoteAiDraft({
      topic: '가'.repeat(100),
      options: JSON.stringify(['나'.repeat(50), '하나', ' 하나 ', ' ', '둘', '셋', '넷', '다섯']),
      reason: '다'.repeat(300),
    });

    expect(draft?.topic).toHaveLength(60);
    expect(draft?.optionTitles).toEqual(['나'.repeat(30), '하나', '둘', '셋', '넷']);
    expect(draft?.reason).toHaveLength(200);
  });

  it('주제가 없으면 초안이 아니고, 선택지가 잘못돼도 주제는 쓴다', () => {
    expect(parseVoteAiDraft({})).toBeNull();
    expect(parseVoteAiDraft({ topic: ' ', options: '["하나"]' })).toBeNull();
    expect(parseVoteAiDraft({ topic: '주제', options: '깨진 값' })).toEqual({
      topic: '주제',
      optionTitles: [],
      reason: null,
    });
    expect(parseVoteAiDraft({ topic: '주제', options: '[1, "하나", null]' })?.optionTitles).toEqual(
      ['하나'],
    );
  });
});
