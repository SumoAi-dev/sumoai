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

function questionWithChip(chip: string, text: string) {
  return { chip, question: text, evidence: '민지', options: [{ label: '1', description: '' }] };
}

describe('AiService.summarize', () => {
  it('세 줄까지만 남기고 질문에 id 를 붙인다', async () => {
    const option = { label: 'A', description: '' };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['1', '2', '3', '4'],
          questions: [
            { chip: 'c', question: 'q', evidence: 'e', options: [option, option, option, option] },
          ],
        },
      },
    });

    const summary = await service.summarize(chat);

    expect(summary.lines).toEqual(['1', '2', '3']);
    expect(summary.questions[0]).toMatchObject({ id: 'q1-1', chip: 'c' });
    expect(summary.questions[0]?.options).toHaveLength(3);
  });

  it('다시 요약하면 질문 번호를 새로 붙인다', async () => {
    const option = { label: 'A', description: '' };
    const question = { chip: 'c', question: 'q', evidence: 'e', options: [option, option] };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: { lines: ['오사카'], questions: [question] },
      },
    });

    const first = await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: chat.messages,
    });
    const second = await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: [...chat.messages, { author: '나', text: '예산은 80만 원' }],
    });

    expect(first.questions[0]?.id).toBe('q1-1');
    expect(second.questions[0]?.id).toBe('q2-1');
  });

  it('질문은 다섯 개까지만 남긴다', async () => {
    const option = { label: 'A', description: '' };
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: Array.from({ length: 6 }, (_, index) => ({
            chip: `c${index}`,
            question: 'q',
            evidence: 'e',
            options: [option, option],
          })),
        },
      },
    });

    const summary = await service.summarize(chat);
    expect(summary.questions).toHaveLength(5);
  });

  it('거절당하면 에러를 던진다', async () => {
    const { service } = fakeAnthropic({ parse: { stop_reason: 'refusal', parsed_output: null } });
    await expect(service.summarize(chat)).rejects.toThrow('summary failed');
  });

  it('ㅋㅋㅋ 같은 반응은 빼고 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize({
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
      service.summarize({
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
      service.summarize({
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

    await expect(service.summarize({ ...chat, trigger: 'manual' })).resolves.toMatchObject({
      lines: ['오사카'],
      status: 'ready',
    });
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('최근 대화 창이 밀려도 새 메시지가 있으면 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const firstWindow = Array.from({ length: 300 }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    }));

    await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: firstWindow,
    });
    await expect(
      service.summarize({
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

    await service.summarize(request);
    await expect(service.summarize(request)).resolves.toMatchObject({
      lines: ['오사카'],
      status: 'skipped',
      skipReason: 'unchanged',
    });
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('다시 분석할 때는 이전 정리와 새 메시지만 넣는다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      messages: tenMessages(),
    });
    await service.summarize({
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

    await service.summarize({ ...room, messages: before });
    // 맨 앞 하나가 밀려나고 끝은 다시 '좋아'라서 개수 · 마지막 메시지가 그대로다.
    await expect(
      service.summarize({
        ...room,
        messages: [...before.slice(1, -1), { author: '나', text: '예산은 80만 원' }, ok],
      }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(2);
  });

  it('앞부분이 달라졌으면 새 메시지만이 아니라 전체를 다시 정리한다', async () => {
    const { client, service } = fakeAnthropic({ parse: parsedSummary });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    await service.summarize({ ...room, messages: tenMessages() });
    await service.summarize({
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

  it('같은 칩의 질문이 두 번 나오면 앞의 것만 남긴다', async () => {
    const { service } = fakeAnthropic({
      parse: {
        stop_reason: 'end_turn',
        parsed_output: {
          lines: ['오사카'],
          questions: [
            questionWithChip('예산은?', '숙박비'),
            questionWithChip('예산은', '교통비'),
            questionWithChip('날짜?', '언제'),
          ],
        },
      },
    });

    const result = await service.summarize(chat);

    expect(result.questions.map((item) => item.question)).toEqual(['숙박비', '언제']);
  });

  it('창이 밀려 전체를 다시 정리할 때도 이전 정리를 같이 넣는다', async () => {
    const { client, service } = fakeAnthropic({
      parse: { stop_reason: 'end_turn', parsed_output: { lines: ['예산 80만 원'], questions: [] } },
    });
    const room = { roomTitle: '일본 여행 방', roomId: 'japan-trip' };

    await service.summarize({ ...room, messages: tenMessages() });
    await service.summarize({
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

  it('자동 분석은 30초 안에 다시 부르지 않는다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      trigger: 'auto',
      messages: tenMessages(),
    });
    vi.setSystemTime(11_000);
    await expect(
      service.summarize({
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: tenMessages([{ author: '나', text: '예산은 80만 원' }]),
      }),
    ).resolves.toMatchObject({ status: 'skipped', skipReason: 'cooldown' });
    expect(client.beta.messages.parse).toHaveBeenCalledOnce();
  });

  it('날짜가 바뀐 뒤 직접 요약해도 어제 자동 분석 횟수를 오늘로 넘기지 않는다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T00:00:00Z'));
    const { client, service } = fakeAnthropic({ parse: parsedSummary });

    for (let index = 0; index < 20; index += 1) {
      vi.setSystemTime(new Date(`2026-12-22T00:${String(index).padStart(2, '0')}:00Z`));
      await service.summarize({
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: tenMessages(index === 0 ? [] : [{ author: '나', text: `추가 ${index}` }]),
      });
    }

    vi.setSystemTime(new Date('2026-12-23T00:00:00Z'));
    await service.summarize({
      roomTitle: '일본 여행 방',
      roomId: 'japan-trip',
      trigger: 'manual',
      messages: tenMessages([{ author: '나', text: '오늘 직접 요약' }]),
    });
    await expect(
      service.summarize({
        roomTitle: '일본 여행 방',
        roomId: 'japan-trip',
        trigger: 'auto',
        messages: tenMessages([{ author: '나', text: '오늘 자동 요약' }]),
      }),
    ).resolves.toMatchObject({ status: 'ready' });
    expect(client.beta.messages.parse).toHaveBeenCalledTimes(22);
  });
});

afterEach(() => {
  vi.useRealTimers();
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
