// TODO: 채팅방 API 가 연결되면 이 파일을 지운다.
// 채팅방 화면이 아직 가짜 방 id('japan-trip')와 가짜 투표 id('open')를 넘긴다. 개발 중에만 진짜 id 로 바꿔서,
// 채팅방에서 투표 화면으로 들어와도 서버의 투표를 쓸 수 있게 한다. 진짜 id(숫자)는 그대로 둔다.

const SERVER_ID_PATTERN = /^\d+$/;
// 시드의 "일본 여행 방". 다르면 env 로 바꾼다.
const DEV_ROOM_ID = process.env.EXPO_PUBLIC_DEV_VOTE_ROOM_ID || '1';

// 이번에 앱을 켠 뒤 마지막으로 만든 투표. 다른 사람으로 다시 로그인해도 남는다.
let lastCreatedVoteId: string | null = null;

export function rememberDevVoteId(voteId: string) {
  lastCreatedVoteId = voteId;
}

export function toServerRoomId(roomId: string | undefined): string {
  if (roomId !== undefined && SERVER_ID_PATTERN.test(roomId)) {
    return roomId;
  }
  return __DEV__ ? DEV_ROOM_ID : (roomId ?? '');
}

export function toServerVoteId(voteId: string): string {
  if (SERVER_ID_PATTERN.test(voteId)) {
    return voteId;
  }
  return __DEV__ && lastCreatedVoteId !== null ? lastCreatedVoteId : voteId;
}
