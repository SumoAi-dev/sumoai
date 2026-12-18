// 마감 시각 글자 만들기 · 날짜 계산. React 를 쓰지 않는 순수 함수만 둔다.

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;

// 예) 12월 14일 (월)
export function formatDeadlineDate(date: Date): string {
  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${WEEKDAY_LABELS[date.getDay()]})`;
}

// 예) 오후 11:00, 오전 12:00
export function formatDeadlineTime(date: Date): string {
  const hours = date.getHours();
  const meridiem = hours < 12 ? '오전' : '오후';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${meridiem} ${hour12}:${minutes}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

// 날짜만 바꾸고 시각은 그대로 둔다.
export function withDate(base: Date, date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    base.getHours(),
    base.getMinutes(),
  );
}

// 마감이 지금(now)보다 이전이거나 같으면, 같은 시각으로 하루씩 미뤄 지금 이후로 만든다.
// 예) 지금 12/14 16:00, 마감 12/14 11:00 → 12/15 11:00
export function moveToFuture(deadline: Date, now: Date): Date {
  // 이미 지금 이후면 같은 객체를 그대로 돌려준다. (React 가 "안 바뀜"으로 보고 다시 그리지 않는다)
  if (deadline.getTime() > now.getTime()) {
    return deadline;
  }
  const next = new Date(deadline.getTime());
  while (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}

// 시각만 바꾸고 날짜는 그대로 둔다.
export function withTime(base: Date, hours: number, minutes: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes);
}
