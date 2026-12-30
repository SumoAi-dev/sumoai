import type { ChatMessage } from '@sumo-ai/shared';
import type { MessageRecord } from '#repositories';

// DB 의 메시지를 앱에 보내는 모양으로 바꾼다. 보낸 사람의 이메일 같은 정보는 담지 않는다.
export function toChatMessage(message: MessageRecord): ChatMessage {
  return {
    id: message.id.toString(),
    clientMessageId: message.clientMessageId,
    roomId: message.roomId.toString(),
    senderType: message.senderType,
    sender: message.sender && {
      id: message.sender.id.toString(),
      nickname: message.sender.nickname,
      photoUrl: message.sender.profileImageUrl,
    },
    type: message.type,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  };
}
