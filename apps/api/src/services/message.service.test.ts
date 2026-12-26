import { describe, expect, it, vi } from 'vitest';
import type { CreateTextMessageInput, MessageRecord } from '#repositories';
import { MessageService } from './message.service.ts';

const INPUT = { roomId: 1, content: '안녕', clientMessageId: 'client-1' };
const CREATED_AT = new Date('2026-12-24T03:00:00.000Z');

// 7번 사용자가 1번 · 2번 방의 멤버인 상태
function setup() {
  const saved: (MessageRecord & { clientMessageId: string })[] = [];
  const updateLastMessage = vi.fn(async () => {});
  const repositories = {
    roomRepository: { lockActive: async (id: number) => id <= 2, updateLastMessage },
    roomMemberRepository: {
      isActiveMember: async (_roomId: number, userId: number) => userId === 7,
    },
    messageRepository: {
      findByClientMessageId: async (senderId: number, clientMessageId: string) =>
        saved.find(
          (message) =>
            message.sender?.id === senderId && message.clientMessageId === clientMessageId,
        ) ?? null,
      createText: async ({ senderId, ...input }: CreateTextMessageInput) => {
        const message = {
          ...input,
          id: saved.length + 1,
          senderType: 'user' as const,
          sender: { id: senderId, nickname: '재영', profileImageUrl: null },
          type: 'text',
          createdAt: CREATED_AT,
        };
        saved.push(message);
        return message;
      },
    },
  };
  const messageService = new MessageService({
    transactionRepository: { run: (work) => work(repositories) },
  });
  return { messageService, saved, updateLastMessage };
}

describe('MessageService 메시지 보내기', () => {
  it('저장하고 앱에 보낼 모양으로 돌려준다. 방의 마지막 메시지도 바꾼다', async () => {
    const { messageService, updateLastMessage } = setup();

    expect(await messageService.send('7', INPUT)).toEqual({
      isNew: true,
      message: {
        id: '1',
        roomId: '1',
        senderType: 'user',
        sender: { id: '7', nickname: '재영', photoUrl: null },
        type: 'text',
        content: '안녕',
        createdAt: '2026-12-24T03:00:00.000Z',
      },
    });
    expect(updateLastMessage).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ id: 1, createdAt: CREATED_AT }),
    );
  });

  it('같은 clientMessageId 로 다시 보내면 저장하지 않고 처음 메시지를 돌려준다', async () => {
    const { messageService, saved, updateLastMessage } = setup();

    const first = await messageService.send('7', INPUT);
    const second = await messageService.send('7', INPUT);

    expect(second).toEqual({ message: first.message, isNew: false });
    expect(saved).toHaveLength(1);
    expect(updateLastMessage).toHaveBeenCalledTimes(1);
  });

  it('다른 방에서 쓴 clientMessageId 면 거부한다', async () => {
    const { messageService, saved } = setup();
    await messageService.send('7', INPUT);

    await expect(messageService.send('7', { ...INPUT, roomId: 2 })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(saved).toHaveLength(1);
  });

  it.each([
    ['멤버가 아니면', '8', 1],
    ['방이 없으면', '7', 3],
  ])('%s ROOM_NOT_FOUND 이고 저장하지 않는다', async (_name, userId, roomId) => {
    const { messageService, saved } = setup();

    await expect(messageService.send(userId, { ...INPUT, roomId })).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
    expect(saved).toHaveLength(0);
  });
});
