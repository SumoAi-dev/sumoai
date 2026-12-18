import { describe, expect, it } from 'vitest';
import { splitEmphasis } from './emphasis';

describe('splitEmphasis', () => {
  it('** 로 감싼 부분만 굵게 나눈다', () => {
    expect(splitEmphasis('아직 **예산**과 **교토**가 남았어요')).toEqual([
      { text: '아직 ', isBold: false },
      { text: '예산', isBold: true },
      { text: '과 ', isBold: false },
      { text: '교토', isBold: true },
      { text: '가 남았어요', isBold: false },
    ]);
  });

  it('짝이 안 맞으면 글자 그대로 둔다', () => {
    expect(splitEmphasis('1인 **80만 원')).toEqual([{ text: '1인 **80만 원', isBold: false }]);
  });
});
