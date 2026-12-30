import { useEffect, useState } from 'react';

const TICK_MS = 1000;

// deadline(밀리초 시각)까지 남은 초. 1초마다 다시 그리고, 지나면 0 이다.
// 1씩 빼지 않고 매번 시각을 비교해서, 앱을 잠깐 내렸다 와도 정확하다.
function useRemainingSeconds(deadline: number): number {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return Math.max(0, Math.ceil((deadline - now) / TICK_MS));
}

export default useRemainingSeconds;
