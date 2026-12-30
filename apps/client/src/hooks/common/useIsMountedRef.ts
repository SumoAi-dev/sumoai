import { useEffect, useRef } from 'react';

// 화면이 아직 떠 있는지. 서버 응답을 기다리는 사이 사용자가 나갔으면 current 가 false 다.
function useIsMountedRef() {
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return isMountedRef;
}

export default useIsMountedRef;
