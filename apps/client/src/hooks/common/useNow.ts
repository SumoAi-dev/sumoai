import { useEffect, useState } from 'react';

const TICK_MS = 30_000;

// 지금 시각. 화면을 켜 둔 채로 있어도 "남은 시간" · 마감 여부가 따라가도록 30초마다 새로 준다.
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return now;
}

export default useNow;
