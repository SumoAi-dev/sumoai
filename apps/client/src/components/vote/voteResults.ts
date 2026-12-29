import type { VoteDetailResponse, VoteOptionResult } from '@sumo-ai/shared';

export interface VoteResult {
  option: VoteOptionResult;
  // 참여한 사람 중 몇 %가 골랐는지 (0 ~ 100). 여러 개 고르는 투표는 합이 100%를 넘을 수 있다.
  percent: number;
  // 가장 많이 받은 선택지. 동점이면 여러 개, 아무도 투표하지 않았으면 없다.
  isWinner: boolean;
}

// 투표 화면과 채팅방 결과 카드가 같은 규칙으로 1위와 비율을 보여 준다.
export function getVoteResults(
  vote: Pick<VoteDetailResponse, 'options' | 'votedCount'>,
): VoteResult[] {
  const maxVoteCount = Math.max(0, ...vote.options.map((option) => option.voteCount));
  return vote.options.map((option) => ({
    option,
    percent: vote.votedCount > 0 ? Math.round((option.voteCount / vote.votedCount) * 100) : 0,
    isWinner: maxVoteCount > 0 && option.voteCount === maxVoteCount,
  }));
}
