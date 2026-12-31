import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnthropicClient } from '#providers';
import { AiService } from './ai.service.ts';

// 진짜 Claude 를 부르지 않는 가짜 클라이언트. 테스트에 필요한 두 함수만 흉내 낸다.
function fakeAnthropic({ parse, create }: { parse?: unknown; create?: unknown }) {
  const client = {
    beta: { messages: { parse: vi.fn(async () => parse), create: vi.fn(async () => create) } },
  };
  return {
    client,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    service: new AiService({ anthropic: client as unknown as AnthropicClient }),
  };
}

const USER_ID = 'user-1';
const chat = { roomTitle: '일본 여행 방', messages: [{ author: '민지', text: '오사카 가자' }] };
const parsedSummary = {
  stop_reason: 'end_turn',
  parsed_output: { lines: ['오사카'], questions: [] },
};

function tenMessages(extra: { author: string; text: string }[] = []) {
  return [
    ...Array.from({ length: 10 }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    })),
    ...extra,
  ];
}

// id 가 from ~ to 인 의미 있는 메시지
function messagesBetween(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, index) => ({
    id: String(from + index),
    author: '민지',
    text: `의견 ${from + index}`,
  }));
}

function questionWithChip(chip: string, text: string, itemKey = text) {
  return {
    itemKey,
    chip,
    question: text,
    evidence: '민지',
    options: [{ label: '1', description: '' }],
  };
}

describe('AiService.summarize', () => {
  it('고른 답과 이전 질문의 근거 · 선택지를 다음 요약에 넘긴다', async () => {
    const question = {
      ...questionWithChip('숙소는?', '숙소는 어디로 할까요?', 'lodging-area'),
      evidence: '민지님은 경포, 수환님은 안목',
      options: [{ label: '경포', description: '바다 앞' }],
    };
    const { client, service } = fakeAnthropic({
      parse: { stop_reason: 'end_turn', parsed_output: { lines: ['강릉'], questions: [question] } },
    });

    await service.summarize(USER_ID, chat);
    await service.summarize(USER_ID, {
      ...chat,
      messages: [...chat.messages, { author: '나', text: 'KTX 타자' }],
      decisions: [{ itemKey: 'lodging-area', chip: '숙소는?', label: '경포' }],
    });

    const prompt = JSON.stringify(client.beta.messages.parse.mock.calls.at(-1));
    expect(prompt).toContain('lodging-area (숙소는?): 경포');
    expect(prompt).toContain('민지님은 경포, 수환님은 안목');
    expect(prompt).toContain('경포(바다 앞)');
  });

  it('대화가 그대로여도 고른 답이 바뀌면 직접 누른 요약은 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const parse = client.beta.messages.parse;
    const messages = tenMessages();
    const lodging = { itemKey: 'lodging', chip: '숙소는?', label: '경포' };
    const dinner = { itemKey: 'dinner', chip: '저녁은?', label: '회' };
    const request = { ...chat, messages };

    await service.summarize(USER_ID, request);
    // 자동 요약은 답만 바뀌었을 때 AI 를 부르지 않는다
    await expect(
      service.summarize(USER_ID, { ...request, trigger: 'auto', decisions: [lodging] }),
    ).resolves.toMatchObject({ skipReason: 'unchanged' });
    expect(parse).toHaveBeenCalledTimes(1);

    await service.summarize(USER_ID, { ...request, decisions: [lodging, dinner] });
    expect(parse).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(parse.mock.calls.at(-1))).toContain('lodging (숙소는?): 경포');

    // 이미 반영한 답이면 순서가 달라도 다시 부르지 않는다
    await service.summarize(USER_ID, { ...request, decisions: [dinner, lodging] });
    // 늦게 도착한 옛 대화는 답이 달라도 최신 정리를 되돌리지 않는다
    await service.summarize(USER_ID, { ...request, messages: messages.slice(0, 5) });
    expect(parse).toHaveBeenCalledTimes(2);

    await service.summarize(USER_ID, { ...request, decisions: [{ ...lodging, label: '안목' }] });
    expect(parse).toHaveBeenCalledTimes(3);
  });

  it('세 줄까지만 남기고 질문에 id 를 붙인다', async () => {
    const option = { label: 'A', description: '' };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['1', '2', '3', '4'],
          questions: [
            {
              itemKey: 'k',
              chip: 'c',
              question: 'q',
              evidence: 'e',
              options: [option, option, option, option],
            },
          ],
        },
      },
    });

    const summary = await service.summarize(USER_ID, chat);

    expect(summary.lines).toEqual(['1', '2', '3']);
    expect(summary.questions[0]?.id).toMatch(/^[0-9a-f-]{36}-1$/);
    expect(summary.questions[0]).toMatchObject({ chip: 'c' });
    expect(summary.questions[0]?.options).toHaveLength(3);
  });

  it('AI 가 ** 를 붙여 보내도 요약에는 남기지 않는다', async () => {
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: { lines: [' **오사카**로 가요 ', '** 3박 4일이에요 **'], questions: [] },
      },
    });

    const summary = await service.summarize(USER_ID, chat);

    expect(summary.lines).toEqual(['오사카로 가요', '3박 4일이에요']);
  });

  it('다시 요약하면 질문 번호를 새로 붙인다', async () => {
    const option = { label: 'A', description: '' };
    const question = {
      itemKey: 'k',
      chip: 'c',
      question: 'q',
      evidence: 'e',
      options: [option, option],
    };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: { lines: ['오사카'], questions: [question] },
      },
    });

    const first = await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: chat.messages,
    });
    const second = await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: [...chat.messages, { author: '나', text: '예산은 80만 원' }],
    });

    expect(first.questions[0]?.id).toMatch(/-1$/);
    expect(second.questions[0]?.id).toMatch(/-1$/);
    expect(second.questions[0]?.id).not.toBe(first.questions[0]?.id);
  });

  it('질문은 다섯 개까지만 남긴다', async () => {
    const option = { label: 'A', description: '' };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: Array.from({ length: 6 }, (_, index) => ({
            itemKey: `k${index}`,
            chip: `c${index}`,
            question: 'q',
            evidence: 'e',
            options: [option, option],
          })),
        },
      },
    });

    const summary = await service.summarize(USER_ID, chat);
    expect(summary.questions).toHaveLength(5);
  });

  it('거절당하면 에러를 던진다', async () => {
    const { service } = fakeAnthropic({ parse: { stop_reason: 'refusal', parsed_output: null } });
    await expect(service.summarize(USER_ID, chat)).rejects.toThrow('summary failed');
  });

  it('ㅋㅋㅋ 같은 반응은 빼고 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      messages: [
        { author: '민지', text: '오사카 가자' },
        { author: '수환', text: 'ㅋㅋㅋ' },
        { author: '지우', text: 'ㅎㅎㅎ' },
        { author: '나', text: '👍' },
        { author: 'AI', text: 'AI가 일정 관련 내용을 기록하고 있어요' },
      ],
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[0] as unknown as [
      { messages: { content: string }[] },
    ];
    expect(params.messages[0]?.content).toContain('민지: 오사카 가자');
    expect(params.messages[0]?.content).toContain('나: 👍');
    expect(params.messages[0]?.content).not.toContain('ㅋㅋㅋ');
    expect(params.messages[0]?.content).not.toContain('ㅎㅎㅎ');
    expect(params.messages[0]?.content).not.toContain('기록하고 있어요');
  });

  it('반응만 있으면 Claude 를 부르지 않는다', async () => {
    const { client, service } = fakeAnthropic({ parse: {} });

    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        messages: [
          { author: '민지', text: 'ㅋㅋㅋ' },
          { author: '수환', text: 'ㅠㅠ' },
        ],
      }),
    ).resolves.toMatchObject({ lines: [], questions: [], status: 'skipped', skipReason: 'empty' });
    expect(client.beta.messages.parse).not.toHaveBeenCalled();
  });

  it('자동 분석은 필터 후 10개 미만이면 건너뛴다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: chat.messages,
      }),
    ).resolves.toMatchObject({ status: 'skipped', skipReason: 'too_few' });
    expect(client.beta.messages.parse).not.toHaveBeenCalled();
  });

  it('직접 요약은 10개 미만이어도 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await expect(service.summarize(USER_ID, { ...chat, trigger: 'manual' })).resolves.toMatchObject(
      {
        lines: ['오사카'],
        status: 'ready',
      },
    );
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('최근 대화 창이 밀려도 새 메시지가 있으면 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const firstWindow = Array.from({ length: 300 }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    }));

    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: firstWindow,
    });
    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        messages: [...firstWindow.slice(1), { author: '나', text: '예산은 80만 원' }],
      }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('새 대화가 없으면 이전 정리본을 그대로 돌려준다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const request = { roomTitle: '일본 여행 방', roomId: 'japan-trip', messages: chat.messages };

    await service.summarize(USER_ID, request);
    await expect(service.summarize(USER_ID, request)).resolves.toMatchObject({
      lines: ['오사카'],
      status: 'skipped',
      skipReason: 'unchanged',
    });
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('다시 분석할 때는 이전 정리와 새 메시지만 넣는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: tenMessages(),
    });
    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: tenMessages([{ author: '나', text: '예산은 80만 원' }]),
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[1] as unknown as [
      { messages: { content: string }[] },
    ];
    expect(params.messages[0]?.content).toContain('이전 정리:');
    expect(params.messages[0]?.content).toContain('오사카');
    expect(params.messages[0]?.content).toContain('나: 예산은 80만 원');
    expect(params.messages[0]?.content).not.toContain('민지: 의견 1');
  });

  it('300개 창에서 끝 메시지가 같아도 중간에 새 메시지가 있으면 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };
    const ok = { author: '나', text: '좋아' };
    const before = [
      ...Array.from({ length: 299 }, (_, index) => ({ author: '민지', text: `의견 ${index + 1}` })),
      ok,
    ];

    await service.summarize(USER_ID, { ...room, messages: before });
    // 맨 앞 하나가 밀려나고 끝은 다시 '좋아'라서 개수 · 마지막 메시지가 그대로다.
    await expect(
      service.summarize(USER_ID, {
        ...room,
        messages: [...before.slice(1, -1), { author: '나', text: '예산은 80만 원' }, ok],
      }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('앞부분이 달라졌으면 새 메시지만이 아니라 전체를 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    await service.summarize(USER_ID, { ...room, messages: tenMessages() });
    await service.summarize(USER_ID, {
      ...room,
      messages: [
        ...tenMessages().slice(2),
        ...tenMessages()
          .slice(0, 3)
          .map((m) => ({ ...m, author: '준호' })),
      ],
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[1] as unknown as [
      { messages: { content: string }[] },
    ];
    expect(params.messages[0]?.content).toContain('민지: 의견 3');
    expect(params.messages[0]?.content).toContain('준호: 의견 1');
  });

  it('칩이 같아도 항목(itemKey)이 다르면 질문을 둘 다 남긴다', async () => {
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [
            questionWithChip('예산은?', '숙박비', 'lodging-budget'),
            questionWithChip('예산은', '교통비', 'transport-budget'),
            questionWithChip('날짜?', '언제', 'date'),
          ],
        },
      },
    });

    const result = await service.summarize(USER_ID, chat);

    expect(result.questions.map((item) => item.question)).toEqual(['숙박비', '교통비', '언제']);
    expect(result.questions.map((item) => item.itemKey)).toEqual([
      'lodging-budget',
      'transport-budget',
      'date',
    ]);
  });

  it('한 응답에서 itemKey 가 겹치면 질문을 버리지 않고 키를 다르게 만든다', async () => {
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [
            questionWithChip('예산은?', '숙박비', 'budget'),
            questionWithChip('예산은?', '교통비', 'budget'),
          ],
        },
      },
    });

    const result = await service.summarize(USER_ID, chat);

    expect(result.questions).toHaveLength(2);
    const [first, second] = result.questions.map((item) => item.itemKey);
    expect(first).toBe('budget');
    expect(second).not.toBe('budget');
  });

  it('지금까지 나온 항목 키를 다음 요약 프롬프트에 넣는다', async () => {
    const { client, service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [questionWithChip('예산은?', '숙박비는 얼마로?', 'lodging-budget')],
        },
      },
    });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    await service.summarize(USER_ID, { ...room, messages: chat.messages });
    client.beta.messages.parse.mockResolvedValueOnce(parsedSummary);
    await service.summarize(USER_ID, {
      ...room,
      messages: [...chat.messages, { author: '나', text: '숙박비는 10만 원' }],
    });
    // 이미 답해서 질문 목록에서 빠진 항목도 기억해 둔다.
    await service.summarize(USER_ID, {
      ...room,
      messages: [
        ...chat.messages,
        { author: '나', text: '숙박비는 10만 원' },
        { author: '민지', text: '숙박비 다시 정하자' },
      ],
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[2] as unknown as [
      { messages: { content: string }[] },
    ];
    expect(params.messages[0]?.content).toContain('lodging-budget: 숙박비는 얼마로?');
  });

  it('창이 밀려 전체를 다시 정리할 때도 이전 정리를 같이 넣는다', async () => {
    const { client, service } = fakeAnthropic({
      parse: { stop_reason: 'end_turn', parsed_output: { lines: ['예산 80만 원'], questions: [] } },
    });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    await service.summarize(USER_ID, { ...room, messages: tenMessages() });
    await service.summarize(USER_ID, {
      ...room,
      messages: [...tenMessages().slice(2), { author: '나', text: '숙소는 난바' }],
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[1] as unknown as [
      { messages: { content: string }[] },
    ];
    expect(params.messages[0]?.content).toContain('이전 정리:');
    expect(params.messages[0]?.content).toContain('예산 80만 원');
    expect(params.messages[0]?.content).toContain('민지: 의견 3');
  });

  it('자동 분석은 새 메시지 9개면 건너뛰고 10개마다 한 번 부른다', async () => {
    vi.useFakeTimers();
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const parse = client.beta.messages.parse;
    const auto = (messages: ReturnType<typeof messagesBetween>) => {
      vi.advanceTimersByTime(60_000);
      return service.summarize(USER_ID, { ...chat, trigger: 'auto', messages });
    };
    const noise = { id: '20', author: '준호', text: 'ㅋㅋ' };

    await auto(messagesBetween(1, 9));
    expect(parse).toHaveBeenCalledTimes(0);
    await auto(messagesBetween(1, 10));
    expect(parse).toHaveBeenCalledTimes(1);
    // 잡담은 세지 않아서 아직 9개다
    await expect(auto([...messagesBetween(1, 19), noise])).resolves.toMatchObject({
      skipReason: 'too_few',
      lastMessageId: '10',
    });
    expect(parse).toHaveBeenCalledTimes(1);
    await auto([...messagesBetween(1, 19), noise, ...messagesBetween(21, 21)]);
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it('300개가 찬 방에서도 새 메시지 10개마다 부른다', async () => {
    vi.useFakeTimers();
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const parse = client.beta.messages.parse;
    for (const [last, calls] of [
      [300, 1],
      [309, 1],
      [310, 2],
      [319, 2],
      [320, 3],
    ] as const) {
      vi.advanceTimersByTime(60_000);
      await service.summarize(USER_ID, {
        ...chat,
        trigger: 'auto',
        messages: messagesBetween(last - 299, last),
      });
      expect(parse).toHaveBeenCalledTimes(calls);
    }
  });

  it('직접 요약은 새 메시지 1개로도 되고, 그때부터 다시 10개를 센다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const parse = client.beta.messages.parse;

    await service.summarize(USER_ID, { ...chat, messages: messagesBetween(1, 1) });
    expect(parse).toHaveBeenCalledTimes(1);
    await service.summarize(USER_ID, {
      ...chat,
      trigger: 'auto',
      messages: messagesBetween(1, 10),
    });
    expect(parse).toHaveBeenCalledTimes(1);
    await service.summarize(USER_ID, {
      ...chat,
      trigger: 'auto',
      messages: messagesBetween(1, 11),
    });
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it('자동 분석은 30초 안에 다시 부르지 않는다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      trigger: 'auto',
      messages: messagesBetween(1, 10),
    });
    vi.setSystemTime(11_000);
    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: messagesBetween(1, 20),
      }),
    ).resolves.toMatchObject({ status: 'skipped', skipReason: 'cooldown', lastMessageId: '10' });
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('날짜가 바뀐 뒤 직접 요약해도 어제 자동 분석 횟수를 오늘로 넘기지 않는다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T00:00:00Z'));
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    for (let index = 0; index < 20; index += 1) {
      vi.setSystemTime(new Date(`2026-12-22T00:${String(index).padStart(2, '0')}:00Z`));
      await service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: messagesBetween(1, (index + 1) * 10),
      });
    }
    vi.setSystemTime(new Date('2026-12-22T01:00:00Z'));
    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: messagesBetween(1, 210),
      }),
    ).resolves.toMatchObject({ skipReason: 'daily_limit' });

    vi.setSystemTime(new Date('2026-12-23T00:00:00Z'));
    await service.summarize(USER_ID, {
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      trigger: 'manual',
      messages: messagesBetween(1, 201),
    });
    await expect(
      service.summarize(USER_ID, {
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: messagesBetween(1, 211),
      }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(22);
  });

  it('같은 방이어도 다른 사용자의 정리본은 돌려주지 않는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const request = { ...chat, roomId: 'new' };

    await service.summarize('user-a', request);
    await expect(service.summarize('user-b', request)).resolves.toMatchObject({
      status: 'ready',
    });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('같은 방 요약이 겹치면 하나씩 돌리고, 앞이 실패해도 다음은 돌린다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    let running = 0;
    let maxRunning = 0;
    let calls = 0;
    client.beta.messages.parse.mockImplementation(async () => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      calls += 1;
      if (calls === 1) throw new Error('boom');
      return parsedSummary;
    });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    const [first, second] = await Promise.allSettled([
      service.summarize(USER_ID, { ...room, messages: chat.messages }),
      service.summarize(USER_ID, {
        ...room,
        messages: [...chat.messages, { author: '나', text: '예산은 80만 원' }],
      }),
    ]);

    expect(first.status).toBe('rejected');
    expect(second).toMatchObject({ status: 'fulfilled', value: { status: 'ready' } });
    expect(maxRunning).toBe(1);
  });

  it('늦게 차례가 온 옛 대화 요청은 최신 정리를 되돌리지 않는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };
    const newer = [...chat.messages, { author: '나', text: '예산은 80만 원' }];

    await service.summarize(USER_ID, { ...room, messages: newer });
    await expect(
      service.summarize(USER_ID, { ...room, messages: chat.messages }),
    ).resolves.toMatchObject({ status: 'skipped', skipReason: 'unchanged' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(1);
  });

  it('방 제목만 있을 때도 다른 사용자의 정리본은 돌려주지 않는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize('user-a', chat);
    await expect(service.summarize('user-b', chat)).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('10개 · 11개 요청이 겹쳐도 11개 결과가 남는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    // 10개 요청이 더 늦게 끝나게 한다. 하나씩 돌리지 않으면 10개 결과가 11개 결과를 덮어쓴다.
    client.beta.messages.parse
      .mockImplementationOnce(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return { stop_reason: 'end_turn', parsed_output: { lines: ['10개'], questions: [] } };
      })
      .mockImplementationOnce(async () => ({
        stop_reason: 'end_turn',
        parsed_output: { lines: ['11개'], questions: [] },
      }));
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };
    const eleven = tenMessages([{ author: '나', text: '예산은 80만 원' }]);

    await Promise.all([
      service.summarize(USER_ID, { ...room, messages: tenMessages() }),
      service.summarize(USER_ID, { ...room, messages: eleven }),
    ]);

    await expect(service.summarize(USER_ID, { ...room, messages: eleven })).resolves.toMatchObject({
      lines: ['11개'],
      analyzedCount: 11,
      status: 'skipped',
    });
  });

  it('같은 사용자가 새 방을 여러 개 만들어도 방 제목이 다르면 정리본을 나눈다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize(USER_ID, { ...chat, roomId: 'new', roomTitle: '오사카 방' });
    await expect(
      service.summarize(USER_ID, { ...chat, roomId: 'new', roomTitle: '제주 방' }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('AI 가 itemKey 를 빼먹어도 요약은 실패하지 않는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const { itemKey: _itemKey, ...withoutKey } = questionWithChip('예산은?', '예산은 얼마로?');

    await service.summarize(USER_ID, chat);

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.parse.mock.calls[0] as unknown as [
      { output_config: { format: { parse: (content: string) => unknown } } },
    ];
    expect(() =>
      params.output_config.format.parse(
        JSON.stringify({ lines: ['오사카'], questions: [withoutKey] }),
      ),
    ).not.toThrow();
  });

  it('itemKey 가 없으면 질문 문장으로, 비어 있으면 순서로 채운다', async () => {
    const { itemKey: _itemKey, ...withoutKey } = questionWithChip('예산은?', '예산은 얼마로?');
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [withoutKey, questionWithChip('날짜?', '언제 갈까?', '  ')],
        },
      },
    });

    const result = await service.summarize(USER_ID, chat);

    expect(result.questions.map((item) => item.itemKey)).toEqual(['예산은 얼마로?', 'item-2']);
  });

  it('서버가 다시 켜져도 질문 id 가 겹치지 않는다', async () => {
    const parse = {
      stop_reason: 'end_turn',
      parsed_output: { lines: ['오사카'], questions: [questionWithChip('예산은?', '예산')] },
    };
    const before = await fakeAnthropic({ parse }).service.summarize(USER_ID, chat);
    const after = await fakeAnthropic({ parse }).service.summarize(USER_ID, chat);

    expect(after.questions[0]?.id).not.toBe(before.questions[0]?.id);
  });

  it('응답에 summaryId 를 넣고, 건너뛴 응답에는 저장된 정리본의 summaryId 를 넣는다', async () => {
    const { service } = fakeAnthropic({ parse: parsedSummary });

    await expect(service.summarize(USER_ID, { ...chat, messages: [] })).resolves.not.toHaveProperty(
      'summaryId',
    );
    const ready = await service.summarize(USER_ID, chat);
    const skipped = await service.summarize(USER_ID, chat);

    expect(ready.summaryId).toEqual(expect.any(String));
    expect(skipped).toMatchObject({ status: 'skipped', summaryId: ready.summaryId });
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function voted(answer: string | null) {
  return [{ itemKey: 'kyoto-day', topic: '교토는 며칠째에?', answer }];
}

describe('AiService.summarize 투표 결과', () => {
  const kyoto = questionWithChip('교토는?', '교토는 며칠째에 갈까요?', 'kyoto-day');
  const budget = questionWithChip('예산은?', '예산은 얼마로 할까요?', 'budget');
  const parse = {
    stop_reason: 'end_turn',
    parsed_output: { lines: ['오사카'], questions: [kyoto, budget] },
  };

  it('투표로 정해진 답을 AI 에 알리고, AI 가 또 물어도 그 질문은 뺀다', async () => {
    const { client, service } = fakeAnthropic({ parse });

    const summary = await service.summarize(USER_ID, chat, voted('2일차, 3일차 (동점)'));

    expect(JSON.stringify(client.beta.messages.parse.mock.calls.at(-1))).toContain(
      'kyoto-day (교토는 며칠째에?): 2일차, 3일차 (동점)',
    );
    expect(JSON.stringify(client.beta.messages.parse.mock.calls.at(-1))).toContain(
      'voteLines 에 한 문장씩만',
    );
    expect(summary.questions.map(({ itemKey }) => itemKey)).toEqual(['budget']);
    expect(summary.voteDecisions).toEqual([
      { itemKey: 'kyoto-day', chip: '교토는 며칠째에?', label: '2일차, 3일차 (동점)' },
    ]);
  });

  it('내가 고른 답과 투표 결과가 다르면 투표 결과를 따른다', async () => {
    const { client, service } = fakeAnthropic({ parse });
    const decisions = [{ itemKey: 'kyoto-day', chip: '교토는?', label: '안 가기' }];

    await service.summarize(USER_ID, { ...chat, decisions }, voted('3일차'));

    const prompt = JSON.stringify(client.beta.messages.parse.mock.calls.at(-1));
    expect(prompt).toContain('3일차');
    expect(prompt).not.toContain('안 가기');
  });

  it('아무도 투표하지 않았으면 질문을 남기고 hasNoVotes 를 붙인다', async () => {
    const { client, service } = fakeAnthropic({ parse });

    const summary = await service.summarize(USER_ID, chat, voted(null));

    expect(JSON.stringify(client.beta.messages.parse.mock.calls.at(-1))).toContain(
      '아무도 투표하지 않은 항목',
    );
    expect(summary.questions.map(({ itemKey, hasNoVotes }) => [itemKey, hasNoVotes])).toEqual([
      ['kyoto-day', true],
      ['budget', undefined],
    ]);
    expect(summary.voteDecisions).toEqual([]);
  });

  it('아무도 투표하지 않았어도 내가 답을 골랐으면 그 답을 정해진 것으로 본다', async () => {
    const { client, service } = fakeAnthropic({ parse });
    const decisions = [{ itemKey: 'kyoto-day', chip: '교토는?', label: '3일차' }];

    await service.summarize(USER_ID, { ...chat, decisions }, voted(null));

    const prompt = JSON.stringify(client.beta.messages.parse.mock.calls.at(-1));
    expect(prompt).toContain('kyoto-day (교토는?): 3일차');
    expect(prompt).not.toContain('아무도 투표하지 않은 항목');
  });

  it('대화가 그대로여도 투표가 새로 끝났으면 직접 누른 요약은 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse });
    const calls = client.beta.messages.parse;

    await service.summarize(USER_ID, chat);
    await service.summarize(USER_ID, chat, voted(null));
    expect(calls).toHaveBeenCalledTimes(2);
    await service.summarize(USER_ID, chat, voted('3일차'));
    expect(calls).toHaveBeenCalledTimes(3);

    // 이미 반영한 결과면 다시 부르지 않고, 저장해 둔 결과를 같이 돌려준다
    const skipped = await service.summarize(USER_ID, chat, voted('3일차'));
    expect(calls).toHaveBeenCalledTimes(3);
    expect(skipped).toMatchObject({ status: 'skipped', voteDecisions: [{ label: '3일차' }] });
  });
});

function voteReply(voteLines?: { itemKey: string; line: string }[]) {
  return {
    stop_reason: 'end_turn',
    parsed_output: { lines: ['오사카로 가요'], questions: [], voteLines },
  };
}

describe('AiService.summarize 투표 결과 문장', () => {
  const tie = '2일차, 3일차 (동점)';
  it('AI 가 쓴 투표 결과 문장을 요약 뒤에 한 번만 붙이고, 모르는 항목의 문장은 버린다', async () => {
    const { service } = fakeAnthropic({
      parse: voteReply([
        { itemKey: 'unknown', line: '없는 투표예요' },
        { itemKey: 'kyoto-day', line: '교토는 2일차와 3일차가 **동점**이에요' },
      ]),
    });

    const summary = await service.summarize(USER_ID, chat, voted(tie));

    expect(summary.lines).toEqual(['오사카로 가요', '교토는 2일차와 3일차가 동점이에요']);
  });

  it.each([
    [tie, '"교토는 며칠째에?" 투표는 2일차, 3일차 동점이에요.'],
    ['3일차', '"교토는 며칠째에?" 투표에서 3일차 의견이 가장 많았어요.'],
  ])('AI 가 투표 결과를 빠뜨리면 괄호 표시 없는 문장으로 채운다: %s', async (answer, line) => {
    const { service } = fakeAnthropic({ parse: voteReply() });

    const summary = await service.summarize(USER_ID, chat, voted(answer));

    expect(summary.lines).toEqual(['오사카로 가요', line]);
  });

  it('다시 정리할 때 지난 투표 결과 문장은 이전 정리에 넣지 않는다', async () => {
    const line = '교토는 3일차에 가기로 했어요';
    const { client, service } = fakeAnthropic({
      parse: voteReply([{ itemKey: 'kyoto-day', line }]),
    });
    await service.summarize(USER_ID, chat, voted('3일차'));

    const messages = [...chat.messages, { author: '민지', text: '숙소는 난바 쪽이 좋겠어' }];
    await service.summarize(USER_ID, { ...chat, messages }, voted('3일차'));

    const prompt = JSON.stringify(client.beta.messages.parse.mock.calls.at(-1));
    expect(prompt).toContain('이전 정리:\\n오사카로 가요');
    expect(prompt).not.toContain(line);
  });
});

describe('AiService.summarize 투표 결과와 itemKey', () => {
  it('내가 고른 답과 같은 답으로 투표가 끝나도 다시 정리하고, 그다음은 건너뛴다', async () => {
    const kyoto = questionWithChip('교토는?', '교토는 며칠째에 갈까요?', 'kyoto-day');
    const { client, service } = fakeAnthropic({
      parse: { stop_reason: 'end_turn', parsed_output: { lines: ['오사카'], questions: [kyoto] } },
    });
    const calls = client.beta.messages.parse;
    const request = {
      ...chat,
      decisions: [{ itemKey: 'kyoto-day', chip: '교토는?', label: '3일차' }],
    };

    await service.summarize(USER_ID, request);
    const summary = await service.summarize(USER_ID, request, voted('3일차'));

    expect(calls).toHaveBeenCalledTimes(2);
    expect(summary).toMatchObject({ questions: [], voteDecisions: [{ label: '3일차' }] });
    await service.summarize(USER_ID, request, voted('3일차'));
    expect(calls).toHaveBeenCalledTimes(2);
  });

  it('겹쳐서 -2 가 붙은 질문도 투표로 정해지면 빼고, 남은 질문의 키는 그대로 둔다', async () => {
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [
            questionWithChip('숙소 예산은?', '숙소 예산은 얼마로 할까요?', 'budget'),
            questionWithChip('교통 예산은?', '교통 예산은 얼마로 할까요?', 'budget'),
            questionWithChip('쇼핑 예산은?', '쇼핑 예산은 얼마로 할까요?', 'budget'),
          ],
        },
      },
    });

    const summary = await service.summarize(USER_ID, chat, [
      { itemKey: 'budget-2', topic: '교통 예산은?', answer: '5만 원' },
    ]);

    expect(summary.questions.map(({ itemKey, chip }) => [itemKey, chip])).toEqual([
      ['budget', '숙소 예산은?'],
      ['budget-3', '쇼핑 예산은?'],
    ]);
  });

  it('itemKey 는 겹쳐서 붙인 번호까지 투표 API 가 받는 100자를 넘지 않는다', async () => {
    const longKey = 'a'.repeat(101);
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [
            questionWithChip('숙소는?', '숙소는?', longKey),
            questionWithChip('저녁은?', '저녁은?', longKey),
          ],
        },
      },
    });

    const summary = await service.summarize(USER_ID, chat);

    expect(summary.questions.map(({ itemKey }) => itemKey)).toEqual([
      'a'.repeat(100),
      `${'a'.repeat(98)}-2`,
    ]);
  });
});

describe('AiService.reply', () => {
  it('앞쪽 AI 인사말을 빼고 user 부터 넘긴다', async () => {
    const { client, service } = fakeAnthropic({
      create: { stop_reason: 'end_turn', content: [{ type: 'text', text: ' 좋아요 ' }] },
    });

    const text = await service.reply({
      ...chat,
      summaryLines: ['오사카'],
      history: [
        { role: 'ai', text: '정리했어요' },
        { role: 'user', text: '예산은?' },
        { role: 'ai', text: '80만 원' },
      ],
      text: '교토는?',
    });

    expect(text).toBe('좋아요');
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.create.mock.calls[0] as unknown as [
      { messages: unknown },
    ];
    expect(params.messages).toEqual([
      { role: 'user', content: '예산은?' },
      { role: 'assistant', content: '80만 원' },
      { role: 'user', content: '교토는?' },
    ]);
  });

  it('단체 대화는 최근 것만 넣는다', async () => {
    const { client, service } = fakeAnthropic({
      create: { stop_reason: 'end_turn', content: [{ type: 'text', text: '좋아요' }] },
    });

    await service.reply({
      roomTitle: '일본 여행 방',
      messages: Array.from({ length: 25 }, (_, index) => ({
        author: '민지',
        text: `의견 ${index + 1}`,
      })),
      summaryLines: ['오사카'],
      history: [],
      text: '예산은?',
    });

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [params] = client.beta.messages.create.mock.calls[0] as unknown as [{ system: string }];
    expect(params.system).toContain('의견 25');
    expect(params.system).toContain('의견 6');
    expect(params.system).not.toContain('의견 5');
    expect(params.system).toContain('지금 정리본:\n오사카');
  });
});
