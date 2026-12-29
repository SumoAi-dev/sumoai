// 투표가 끝났을 때 채팅방에 한 줄로 보이는 알림 문구. 문장은 getVoteClosedNotice 가 조립한다.
export const VOTE_CLOSED_NOTICE = {
  // 마감 이유별 앞말. 직접 마감(owner)은 이름이 들어가서 함수가 만든다.
  deadline: '투표가 끝났어요',
  allVoted: '모두 투표했어요',
  withdrawnUser: '탈퇴한 사용자',
  // 결과
  noVotes: '아무도 투표하지 않았어요',
  twoWayTie: '두 선택지가 같은 표를 받았어요',
  decided: '1위가 정해졌어요',
} as const;

// 선택지 이름이 이보다 길면 한 줄을 넘지 않게 이름을 빼고 짧은 문구를 쓴다
export const NOTICE_TITLE_MAX_LENGTH = 12;
