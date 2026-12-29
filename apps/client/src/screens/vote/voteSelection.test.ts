import { describe, expect, it } from 'vitest';
import { getSelectedOptionIds, toggleOptionId } from './voteSelection';

const options = ['1', '2', '3'].map((id) => ({ id, title: id, description: '', voteCount: 0 }));
const single = { isMultipleChoice: false, myOptionIds: [], options };
const multiple = { isMultipleChoice: true, myOptionIds: [], options };

describe('getSelectedOptionIds: 하나만 고르는 투표', () => {
  it('누른 것 → 내 표 → 첫 번째 선택지 순서로 고른다', () => {
    expect(getSelectedOptionIds(single, null)).toEqual(['1']);
    expect(getSelectedOptionIds({ ...single, myOptionIds: ['2'] }, null)).toEqual(['2']);
    expect(getSelectedOptionIds({ ...single, myOptionIds: ['2'] }, ['3'])).toEqual(['3']);
  });

  it('누른 선택지가 없어졌으면 처음 상태로 본다', () => {
    expect(getSelectedOptionIds(single, ['9'])).toEqual(['1']);
  });
});

describe('getSelectedOptionIds: 여러 개 고르는 투표', () => {
  it('처음에는 아무것도 고르지 않고, 투표했으면 내 표가 골라져 있다', () => {
    expect(getSelectedOptionIds(multiple, null)).toEqual([]);
    expect(getSelectedOptionIds({ ...multiple, myOptionIds: ['1', '3'] }, null)).toEqual([
      '1',
      '3',
    ]);
  });

  it('다 끄면 빈 목록이다 (예전 표가 되살아나지 않는다)', () => {
    expect(getSelectedOptionIds({ ...multiple, myOptionIds: ['1'] }, [])).toEqual([]);
  });

  it('고르는 사이 없어진 선택지만 뺀다', () => {
    expect(getSelectedOptionIds(multiple, ['2', '9'])).toEqual(['2']);
  });
});

describe('toggleOptionId', () => {
  it('하나만 고르는 투표는 누른 것으로 바꾼다', () => {
    expect(toggleOptionId(single, ['1'], '2')).toEqual(['2']);
    expect(toggleOptionId(single, ['1'], '1')).toEqual(['1']);
  });

  it('여러 개 고르는 투표는 켜고 끈다', () => {
    expect(toggleOptionId(multiple, ['1'], '3')).toEqual(['1', '3']);
    expect(toggleOptionId(multiple, ['1', '3'], '1')).toEqual(['3']);
  });
});
