const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// 그날 0시. 날짜가 며칠 차이 나는지 셀 때 쓴다.
function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function countDaysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);
}

// 12월 13일. 올해가 아니면 2025년 12월 13일
export function formatCalendarDate(date: Date, now: Date): string {
  const monthAndDay = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear()
    ? monthAndDay
    : `${date.getFullYear()}년 ${monthAndDay}`;
}

// 채팅방 목록의 시각: 방금 · 5분 전 · 3시간 전 · 어제 · 2일 전 · 12월 13일 · 2025년 12월 13일
// 지금 시각은 부르는 쪽이 넘긴다. 안에서 new Date() 를 부르면 React Compiler 가 처음 결과를 계속 쓴다.
export function formatRelativeTime(isoDate: string, now: Date): string {
  const date = new Date(isoDate);
  const elapsed = now.getTime() - date.getTime();
  const dayDiff = countDaysBetween(date, now);

  // 폰 시계가 서버보다 느려서 미래로 보이는 시각도 방금으로 둔다
  if (elapsed < MINUTE_MS) {
    return '방금';
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)}분 전`;
  }
  if (dayDiff === 0) {
    return `${Math.floor(elapsed / HOUR_MS)}시간 전`;
  }
  if (dayDiff === 1) {
    return '어제';
  }
  if (dayDiff < 7) {
    return `${dayDiff}일 전`;
  }
  return formatCalendarDate(date, now);
}
