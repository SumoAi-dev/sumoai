import VoteCreateScreen from '@/screens/vote/VoteCreateScreen';
import { MOCK_NOW, VOTE_CREATE_FORM_MOCK } from '@/screens/vote/voteFormMock';

// /vote/create → AI 가 만든 투표 (안내 박스 · 달력 · 시간 휠은 화면 안에서 펼친다)
export default function VoteCreateRoute() {
  // API 가 생기면 AI 가 만든 투표 초안을 받아 넘기고, now 는 실제 현재 시각으로 바꾼다.
  return <VoteCreateScreen form={VOTE_CREATE_FORM_MOCK} now={MOCK_NOW} />;
}
