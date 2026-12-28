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
import { getQuickChipDeadline, QUICK_CHIPS, type QuickChipKey } from '@/screens/vote/quickDeadline';

export interface DeadlineEditorHandle {
  // 제출할 마감. 휠이 굴러가는 중이면 지금 보이는 값으로 확정하고, 지난 시각이면 다음 날로 넘긴다.
  confirm: () => Date;
}

interface DeadlineEditorProps {
  ref?: Ref<DeadlineEditorHandle>;
  // 사용자가 고른 마감 그대로 (지난 시간이어도 아직 다음 날로 넘기지 않은 값)
  value: Date;
  // 달력의 오늘 · 빠른 선택 칩 계산 기준
  now: Date;
  onChange: (update: (current: Date) => Date) => void;
}

// 마감 고르기: 날짜 · 시간 칸 + 달력 + 시간 휠 + 빠른 선택 칩. 만들기와 전부 수정이 같이 쓴다.
function DeadlineEditor({ ref, value, now, onChange }: DeadlineEditorProps) {
  const [openPicker, setOpenPicker] = useState<DeadlinePicker | null>(null);
  const [calendarMonth, setCalendarMonth] = useState({
    year: value.getFullYear(),
    month: value.getMonth(),
  });
  const timeWheelRef = useRef<TimeWheelHandle>(null);
  const isPickerOpen = openPicker !== null;
  // 달력 · 휠이 닫혀 있을 때만 지난 시간을 다음 날로 넘겨 보여 준다.
  // 고르는 도중(예: 시만 4시로 바꾼 16:00)에 넘기면 누른 순서에 따라 날짜가 달라져서, 다 고른 뒤에 계산한다.
  const deadline = isPickerOpen ? value : moveToFuture(value, now);
  // 지금 마감 시각과 똑같이 맞아떨어지는 칩이 "고른 칩"이다. 달력 · 휠로 바꾸면 자연히 풀린다.
  const selectedChipKey =
    QUICK_CHIPS.find((chip) => getQuickChipDeadline(chip.key, now).getTime() === deadline.getTime())
      ?.key ?? null;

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
    setOpenPicker(openPicker === picker ? null : picker);
  };

  const handleTimeChange = (change: TimeWheelChange) => {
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
    const next = getQuickChipDeadline(key, now);
    onChange(() => next);
    setCalendarMonth({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <>
      <DeadlineFields
        dateLabel={formatDeadlineDate(deadline)}
        timeLabel={formatDeadlineTime(deadline)}
        openPicker={openPicker}
        onDatePress={() => togglePicker('date')}
        onTimePress={() => togglePicker('time')}
      />
      {openPicker === 'date' ? (
        <DatePickerCard
          viewYear={calendarMonth.year}
          viewMonth={calendarMonth.month}
          today={now}
          selectedDate={deadline}
          onSelectDate={(date) => onChange((current) => withDate(current, date))}
          onPrevMonthPress={() => handleMonthMove(-1)}
          onNextMonthPress={() => handleMonthMove(1)}
          onDonePress={() => setOpenPicker(null)}
        />
      ) : null}
      {openPicker === 'time' ? (
        <TimeWheelCard
          ref={timeWheelRef}
          hours={deadline.getHours()}
          minutes={deadline.getMinutes()}
          onChange={handleTimeChange}
          onDonePress={() => setOpenPicker(null)}
        />
      ) : null}
      <ChipGroup
        chips={QUICK_CHIPS}
        selectedKey={selectedChipKey}
        onChipPress={handleQuickChipPress}
      />
    </>
  );
}

export default DeadlineEditor;
