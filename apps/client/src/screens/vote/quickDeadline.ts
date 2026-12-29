import type { Chip } from '@/screens/vote/components/form/ChipGroup';
import { addHours, withTime } from '@/screens/vote/deadlineFormat';

// 마감 빠른 선택 칩. 만들기와 수정(전부 · 일부)이 같이 쓴다.
export type QuickChipKey = 'oneHour' | 'threeHours' | 'tonight' | 'tomorrow';

export const QUICK_CHIPS: readonly Chip<QuickChipKey>[] = [
  { key: 'oneHour', label: '1시간 후' },
  { key: 'threeHours', label: '3시간 후' },
  { key: 'tonight', label: '오늘 밤' },
  { key: 'tomorrow', label: '내일' },
];

const CHIP_HOURS = { oneHour: 1, threeHours: 3, tomorrow: 24 } as const;
const MINUTE_STEP = 10;

// 칩을 눌렀을 때의 마감 시각.
// - 오늘 밤: 오늘이 끝나는 순간, 곧 다음 날 00:00
// - 나머지: N시간 뒤. 시간 휠이 10분 단위라서 분을 올림한다 (60분이 되면 Date 가 다음 시로 넘긴다)
export function getQuickChipDeadline(key: QuickChipKey, now: Date): Date {
  if (key === 'tonight') {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0);
  }
  const later = addHours(now, CHIP_HOURS[key]);
  return withTime(
    later,
    later.getHours(),
    Math.ceil(later.getMinutes() / MINUTE_STEP) * MINUTE_STEP,
  );
}

// 마감을 늘리기만 할 수 있을 때 못 누르는 칩: 지금 마감보다 이르거나 같은 것
export function getTooEarlyChipKeys(savedDeadline: Date, now: Date): QuickChipKey[] {
  return QUICK_CHIPS.map((chip) => chip.key).filter(
    (key) => getQuickChipDeadline(key, now).getTime() <= savedDeadline.getTime(),
  );
}
