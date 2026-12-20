import MyInfoScreen from '@/screens/my-info/MyInfoScreen';
import { MY_INFO_MOCK } from '@/screens/my-info/myInfoMock';

export default function MyInfoRoute() {
  // API 가 생기면 이 줄을 useMyInfoQuery() 결과로 바꾼다.
  return <MyInfoScreen myInfo={MY_INFO_MOCK} />;
}
