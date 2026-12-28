import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import ChipGroup from '@/screens/vote/components/form/ChipGroup';
import DatePickerCard from '@/screens/vote/components/form/DatePickerCard';
import DeadlineFields, { type DeadlinePicker } from '@/screens/vote/components/form/DeadlineFields';
import TimeWheelCard, {
  applyTimeWheelChange,
  type TimeWheelChange,
  type TimeWheelHandle,
} from '@/screens/vote/components/form/TimeWheelCard';
import {
  formatDeadlineDate,
  formatDeadlineTime,
  moveToFuture,
  withDate,
} from '@/screens/vote/deadlineFormat';
import {
  getQuickChipDeadline,
  getTooEarlyChipKeys,
  QUICK_CHIPS,
  type QuickChipKey,
} from '@/screens/vote/quickDeadline';

export interface DeadlineEditorHandle {
  // 제출할 마감. 휠이 굴러가는 중이면 지금 보이는 값으로 확정하고, 지난 시각이면 다음 날로 넘긴다.
  confirm: () => Date;
}

interface DeadlineEditorProps {
  ref?: Ref<DeadlineEditorHandle>;
  // 사용자가 고른 마감 그대로 (지난 시간이어도 아직 다음 날로 넘기지 않은 값)
  value: Date;
  // 켜진 칩을 다시 눌러 끄면 돌아갈 마감. 만들기는 처음 값, 수정은 저장된 마감
  resetValue: Date;
  // 달력의 오늘 · 빠른 선택 칩 계산 기준
  now: Date;
  // 투표가 시작돼 마감을 늘리기만 할 수 있으면 true. 달력 · 휠은 못 열고 저장된 마감보다 뒤인 칩만 누른다.
  isExtendOnly?: boolean;
  onChange: (update: (current: Date) => Date) => void;
}

// 마감 고르기: 날짜 · 시간 칸 + 달력 + 시간 휠 + 빠른 선택 칩. 만들기와 수정이 같이 쓴다.
function DeadlineEditor({
  ref,
  value,
  resetValue,
  now,
  isExtendOnly = false,
  onChange,
}: DeadlineEditorProps) {
  const [pressedPicker, setPressedPicker] = useState<DeadlinePicker | null>(null);
  // 눌러서 켠 칩. 마감 시각이 우연히 같다고 켜지지는 않는다. 달력 · 휠로 바꾸면 꺼진다.
  const [pressedChipKey, setPressedChipKey] = useState<QuickChipKey | null>(null);
  const [calendarMonth, setCalendarMonth] = useState({
    year: value.getFullYear(),
    month: value.getMonth(),
  });
  const timeWheelRef = useRef<TimeWheelHandle>(null);
  // 달력을 연 사이 누가 투표해 늘리기만 할 수 있게 되면 닫는다
  const openPicker = isExtendOnly ? null : pressedPicker;
  const isPickerOpen = openPicker !== null;
  // 달력 · 휠이 닫혀 있을 때만 지난 시간을 다음 날로 넘겨 보여 준다.
  // 고르는 도중(예: 시만 4시로 바꾼 16:00)에 넘기면 누른 순서에 따라 날짜가 달라져서, 다 고른 뒤에 계산한다.
  const deadline = isPickerOpen ? value : moveToFuture(value, now);
  // 늘리기 전용이 되면서 거절된 칩(마감이 저장된 값으로 되돌아감)은 켜 두지 않는다
  const selectedChipKey =
    isExtendOnly && deadline.getTime() <= resetValue.getTime() ? null : pressedChipKey;

  useImperativeHandle(ref, () => ({
    confirm: () => {
      let confirmed = deadline;
      for (const change of timeWheelRef.current?.commitPending() ?? []) {
        confirmed = applyTimeWheelChange(confirmed, change);
      }
      return moveToFuture(confirmed, new Date());
    },
  }));

  // 같은 칸을 다시 누르면 닫고, 다른 칸이면 그쪽을 연다.
  const togglePicker = (picker: DeadlinePicker) => {
    if (!isPickerOpen) {
      // 닫혀 있다가 열 때는 화면에 보이던 값(다음 날로 넘긴 값)에서 고르기 시작한다.
      onChange(() => deadline);
    }
    setPressedPicker(openPicker === picker ? null : picker);
  };

  const handleTimeChange = (change: TimeWheelChange) => {
    setPressedChipKey(null);
    onChange((current) => applyTimeWheelChange(current, change));
  };

  const handleMonthMove = (step: number) => {
    setCalendarMonth(({ year, month }) => {
      const next = new Date(year, month + step, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleQuickChipPress = (key: QuickChipKey) => {
    // 휠이 아직 굴러가는 중이면 그 선택은 버린다. 안 그러면 늦게 멈추면서 칩이 정한 시간을 바꾼다.
    timeWheelRef.current?.discardPending();
    const isTurningOff = key === selectedChipKey;
    // now 는 30초마다 바뀌는 값이라, 누른 순간의 시각으로 계산한다
    const next = isTurningOff ? resetValue : getQuickChipDeadline(key, new Date());
    setPressedChipKey(isTurningOff ? null : key);
    onChange(() => next);
    setCalendarMonth({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <>
      <DeadlineFields
        dateLabel={formatDeadlineDate(deadline)}
        timeLabel={formatDeadlineTime(deadline)}
        openPicker={openPicker}
        isHighlighted={isExtendOnly && deadline.getTime() > resetValue.getTime()}
        onDatePress={isExtendOnly ? undefined : () => togglePicker('date')}
        onTimePress={isExtendOnly ? undefined : () => togglePicker('time')}
      />
      {openPicker === 'date' ? (
        <DatePickerCard
          viewYear={calendarMonth.year}
          viewMonth={calendarMonth.month}
          today={now}
          selectedDate={deadline}
          onSelectDate={(date) => {
            setPressedChipKey(null);
            onChange((current) => withDate(current, date));
          }}
          onPrevMonthPress={() => handleMonthMove(-1)}
          onNextMonthPress={() => handleMonthMove(1)}
          onDonePress={() => setPressedPicker(null)}
        />
      ) : null}
      {openPicker === 'time' ? (
        <TimeWheelCard
          ref={timeWheelRef}
          hours={deadline.getHours()}
          minutes={deadline.getMinutes()}
          onChange={handleTimeChange}
          onDonePress={() => setPressedPicker(null)}
        />
      ) : null}
      <ChipGroup
        chips={QUICK_CHIPS}
        selectedKey={selectedChipKey}
        disabledKeys={isExtendOnly ? getTooEarlyChipKeys(resetValue, now) : []}
        onChipPress={handleQuickChipPress}
      />
    </>
  );
}

export default DeadlineEditor;
