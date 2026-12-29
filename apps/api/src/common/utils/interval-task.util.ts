// 정해진 간격마다 task 를 부르는 작은 스케줄러. 돌려받은 함수를 부르면 멈춘다.
// - 시작하자마자 한 번 부른다 (서버가 꺼져 있던 동안 밀린 일을 바로 처리).
// - 앞 차례가 아직 안 끝났으면 이번 차례는 건너뛴다 (같은 일이 겹쳐 돌지 않게).
// - task 가 실패해도 타이머는 멈추지 않고 다음 차례에 다시 부른다.
export function startIntervalTask(
  name: string,
  task: () => Promise<unknown>,
  intervalMs: number,
): () => void {
  let isRunning = false;

  const runOnce = async () => {
    if (isRunning) {
      return;
    }
    isRunning = true;
    try {
      await task();
    } catch (error) {
      console.error(`[${name}] 실패`, error);
    } finally {
      isRunning = false;
    }
  };

  void runOnce();
  const timer = setInterval(() => void runOnce(), intervalMs);
  return () => clearInterval(timer);
}
