import { useQuery } from '@tanstack/react-query';
import { getDevUsers } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

// 개발용 로그인으로 고를 수 있는 사용자 목록.
// 개발 모드(__DEV__)에서만 서버에 묻고, 서버가 꺼 두었으면(404) 다시 묻지 않는다.
// 로그인 화면이 열릴 때마다 새로 받아서, 방금 탈퇴한 사람의 버튼이 남지 않게 한다.
function useDevUsersQuery() {
  return useQuery({
    queryKey: queryKeys.devUsers.all(),
    queryFn: getDevUsers,
    enabled: __DEV__,
    retry: false,
  });
}

export default useDevUsersQuery;
