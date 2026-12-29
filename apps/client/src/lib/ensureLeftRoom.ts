import { getRoom, leaveRoom } from '@/lib/api';
import { toAppError } from '@/lib/appError';

const isRoomNotFound = (error: unknown) => toAppError(error).code === 'ROOM_NOT_FOUND';

// 응답을 받지 못했을 때 이미 나갔는지. 확인도 못 하면 나가지 못한 것으로 본다.
async function hasLeftRoom(roomId: string, accessToken: string | null): Promise<boolean> {
  try {
    await getRoom(roomId, accessToken);
    return false;
  } catch (error) {
    return isRoomNotFound(error);
  }
}

// 방에서 나간다. 나가지 못했으면 에러를 던진다.
export async function ensureLeftRoom(roomId: string, accessToken: string | null): Promise<void> {
  try {
    await leaveRoom(roomId, accessToken);
  } catch (error) {
    // 다른 기기에서 이미 나갔다
    if (isRoomNotFound(error)) {
      return;
    }
    // 서버는 처리했는데 응답만 끊겼을 수 있다. 나갔는데 "나가지 못했어요" 라고 하지 않게 확인한다.
    if (toAppError(error).kind === 'network' && (await hasLeftRoom(roomId, accessToken))) {
      return;
    }
    throw error;
  }
}
