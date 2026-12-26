import type { ChatMessage } from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { toChatMessage } from '#common/utils/chat-message.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type {
  MessageRepository,
  RoomMemberRepository,
  RoomRepository,
  TransactionRunner,
} from '#repositories';
import { roomNotFound } from './room.service.ts';

// 트랜잭션 안에서 쓰는 저장소 메서드
type MessageTransactionRepositories = {
  roomRepository: Pick<RoomRepository, 'lockActive' | 'updateLastMessage'>;
  roomMemberRepository: Pick<RoomMemberRepository, 'isActiveMember'>;
  messageRepository: Pick<MessageRepository, 'findByClientMessageId' | 'createText'>;
};

// 테스트에서 가짜 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  transactionRepository: TransactionRunner<MessageTransactionRepositories>;
};

type SendInput = {
  roomId: number;
  content: string;
  clientMessageId: string;
};

type SendResult = {
  message: ChatMessage;
  // 이번에 새로 저장했으면 true, 전에 저장한 메시지를 돌려준 것이면 false
  isNew: boolean;
};

export class MessageService {
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({ transactionRepository }: Deps) {
    this.transactionRepository = transactionRepository;
  }

  // 메시지를 저장한다. 실시간 전송은 저장이 끝난 뒤 controller 가 한다.
  // 입장한 뒤 방을 나갔을 수 있으므로, 보낼 때마다 멤버인지 다시 확인한다.
  async send(userId: string, input: SendInput): Promise<SendResult> {
    const senderId = parseUserId(userId);

    return this.transactionRepository.run(
      async ({ roomRepository, roomMemberRepository, messageRepository }) => {
        const isLocked = await roomRepository.lockActive(input.roomId);
        if (!isLocked || !(await roomMemberRepository.isActiveMember(input.roomId, senderId))) {
          throw roomNotFound();
        }

        // 앱이 ack 를 못 받아 다시 보낸 경우. 방을 잠근 뒤 찾으므로 동시에 두 번 와도 한 번만 저장된다.
        const existing = await messageRepository.findByClientMessageId(
          senderId,
          input.clientMessageId,
        );
        if (existing) {
          if (existing.roomId !== input.roomId) {
            throw new HttpError(
              400,
              'VALIDATION_FAILED',
              '다른 채팅방에서 이미 쓴 clientMessageId 입니다.',
            );
          }
          return { message: toChatMessage(existing), isNew: false };
        }

        const created = await messageRepository.createText({ ...input, senderId });
        await roomRepository.updateLastMessage(input.roomId, created);
        return { message: toChatMessage(created), isNew: true };
      },
    );
  }
}
