import { beforeEach, describe, expect, it } from 'vitest';
import {
  findVoteMessageId,
  forgetVoteRequest,
  rememberVoteRequest,
  toVoteRequestKey,
} from './unconfirmedVoteRequest';

const NOW = Date.parse('2027-01-10T14:00:00.000Z');
const MINUTE_MS = 60 * 1000;
const BODY = {
  topic: '점심 메뉴',
  options: [{ title: '김밥' }, { title: '라면' }],
  isMultipleChoice: false,
  deadline: '2027-01-11T15:00:00.000Z',
  itemKey: null,
};
const KEY = toVoteRequestKey('1', '10', BODY);

describe('unconfirmedVoteRequest', () => {
  beforeEach(() => {
    forgetVoteRequest('first');
    rememberVoteRequest(KEY, 'first', NOW);
  });

  it('같은 내용이면 마감이 달라도 앞서 보낸 요청의 번호를 돌려준다', () => {
    const key = toVoteRequestKey('1', '10', { ...BODY, deadline: '2027-01-12T15:00:00.000Z' });

    expect(findVoteMessageId(key, NOW + 9 * MINUTE_MS)).toBe('first');
  });

  it.each([
    ['사람', toVoteRequestKey('2', '10', BODY)],
    ['방', toVoteRequestKey('1', '11', BODY)],
    ['주제', toVoteRequestKey('1', '10', { ...BODY, topic: '저녁 메뉴' })],
    ['선택지', toVoteRequestKey('1', '10', { ...BODY, options: [{ title: '김밥' }] })],
    ['방식', toVoteRequestKey('1', '10', { ...BODY, isMultipleChoice: true })],
    ['AI 질문', toVoteRequestKey('1', '10', { ...BODY, itemKey: 'lunch' })],
  ])('%s 이(가) 다르면 null', (_name, key) => {
    expect(findVoteMessageId(key, NOW)).toBeNull();
  });

  it('다른 투표를 보내거나 그 투표가 성공해도 앞의 번호는 남는다', () => {
    const otherKey = toVoteRequestKey('1', '11', BODY);
    rememberVoteRequest(otherKey, 'other', NOW);
    expect(findVoteMessageId(KEY, NOW)).toBe('first');

    forgetVoteRequest('other');
    expect(findVoteMessageId(otherKey, NOW)).toBeNull();
    expect(findVoteMessageId(KEY, NOW)).toBe('first');
  });

  it('내용을 고쳐 같은 번호로 보냈으면, 지울 때 고치기 전 내용의 기억도 지운다', () => {
    const editedKey = toVoteRequestKey('1', '10', { ...BODY, topic: '저녁 메뉴' });
    rememberVoteRequest(editedKey, 'first', NOW);

    forgetVoteRequest('first');

    expect(findVoteMessageId(KEY, NOW)).toBeNull();
    expect(findVoteMessageId(editedKey, NOW)).toBeNull();
  });

  it('10분이 지났거나 지웠으면 null', () => {
    expect(findVoteMessageId(KEY, NOW + 10 * MINUTE_MS)).toBeNull();

    forgetVoteRequest('first');
    expect(findVoteMessageId(KEY, NOW)).toBeNull();
  });
});
