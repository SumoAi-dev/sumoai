import { useQuery } from '@tanstack/react-query';
import { getHealth } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health.all(),
    queryFn: getHealth,
  });
}

export default useHealthQuery;
