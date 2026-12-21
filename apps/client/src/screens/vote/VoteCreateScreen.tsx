import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AddOptionButton from '@/screens/vote/components/form/AddOptionButton';
import AiTipButton from '@/screens/vote/components/form/AiTipButton';
import ChipGroup, { type Chip } from '@/screens/vote/components/form/ChipGroup';
import DatePickerCard from '@/screens/vote/components/form/DatePickerCard';
import DeadlineFields, { type DeadlinePicker } from '@/screens/vote/components/form/DeadlineFields';
import FormNoticeBox from '@/screens/vote/components/form/FormNoticeBox';
import MultipleChoiceRow from '@/screens/vote/components/form/MultipleChoiceRow';
import TimeWheelCard, {
  applyTimeWheelChange,
  type TimeWheelChange,
  type TimeWheelHandle,
} from '@/screens/vote/components/form/TimeWheelCard';
import VoteInputField from '@/screens/vote/components/form/VoteInputField';
import {
  addHours,
  formatDeadlineDate,
  formatDeadlineTime,
  moveToFuture,
  withDate,
  withTime,
} from '@/screens/vote/deadlineFormat';
import {
  MAX_OPTION_COUNT,
  MIN_OPTION_COUNT,
  type VoteCreateForm,
  type VoteFormOption,
} from '@/screens/vote/voteFormMock';
import { theme } from '@/styles/theme';

type QuickChipKey = 'oneHour' | 'tonight' | 'tomorrow' | 'threeDays';

const QUICK_CHIPS: readonly Chip<QuickChipKey>[] = [
  { key: 'oneHour', label: '1시간 후' },
  { key: 'tonight', label: '오늘 밤' },
  { key: 'tomorrow', label: '내일' },
  { key: 'threeDays', label: '3일 후' },
];

// "밤" 칩이 오늘에서 며칠 뒤 밤인지. "밤"은 23:00 으로 둔다.
const NIGHT_CHIP_DAY_OFFSETS = { tonight: 0, tomorrow: 1, threeDays: 3 } as const;
const NIGHT_HOUR = 23;

// 빠른 선택 칩을 눌렀을 때의 마감 시각
function getQuickChipDeadline(key: QuickChipKey, now: Date): Date {
  if (key === 'oneHour') {
    // 분은 10분 단위라서 올림한다. 60분이 되면 Date 가 알아서 다음 시로 넘긴다.
    const oneHourLater = addHours(now, 1);
    const roundedMinutes = Math.ceil(oneHourLater.getMinutes() / 10) * 10;
    return withTime(oneHourLater, oneHourLater.getHours(), roundedMinutes);
  }
  const dayOffset = NIGHT_CHIP_DAY_OFFSETS[key];
  const night = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + dayOffset,
    NIGHT_HOUR,
    0,
  );
  // 밤 11시가 넘은 뒤 "오늘 밤"을 누르면 이미 지난 시각이라 다음 날 밤으로 미룬다.
  return moveToFuture(night, now);
}

// 화면 상태를 쓰지 않는 버튼 동작. 지금은 어디로 가야 하는지 기록만 한다.
function handleBackPress() {
  console.log('[create.back] AI 제안 모두 보기로 돌아가기 (투표를 만들지 않음)');
}

interface VoteCreateScreenProps {
  form: VoteCreateForm;
  // 달력의 오늘 · 빠른 선택 칩 계산 기준
  now: Date;
}

function VoteCreateScreen({ form, now }: VoteCreateScreenProps) {
  const insets = useSafeAreaInsets();

  const [isTipOpen, setIsTipOpen] = useState(false);
  const [topic, setTopic] = useState(form.topic);
  const [options, setOptions] = useState<VoteFormOption[]>(form.options);
  const [isMultipleChoice, setIsMultipleChoice] = useState(form.isMultipleChoice);
  // 사용자가 고른 마감 그대로 (지난 시간이어도 아직 다음 날로 넘기지 않은 값)
  const [pickedDeadline, setPickedDeadline] = useState(form.deadline);
  const [openPicker, setOpenPicker] = useState<DeadlinePicker | null>(null);
  const isPickerOpen = openPicker !== null;
  const timeWheelRef = useRef<TimeWheelHandle>(null);
  // 화면에 보여 주고 제출하는 마감. 달력 · 휠이 닫혀 있을 때만 지난 시간을 다음 날로 넘긴다.
  // 고르는 도중(예: 시만 4시로 바꾼 16:00)에 넘기면 누른 순서에 따라 날짜가 달라져서, 다 고른 뒤에 계산한다.
  // 상태로 저장하지 않고 그릴 때마다 계산하므로, 휠이 닫히며 늦게 보낸 선택도 먼저 반영된 뒤 계산된다.
  const deadline = isPickerOpen ? pickedDeadline : moveToFuture(pickedDeadline, now);
  const [calendarMonth, setCalendarMonth] = useState({
    year: form.deadline.getFullYear(),
    month: form.deadline.getMonth(),
  });

  const canDeleteOption = options.length > MIN_OPTION_COUNT;
  // 지금 마감 시각과 똑같이 맞아떨어지는 칩이 "고른 칩"이다. 달력 · 휠로 바꾸면 자연히 풀린다.
  const selectedChipKey =
    QUICK_CHIPS.find((chip) => getQuickChipDeadline(chip.key, now).getTime() === deadline.getTime())
      ?.key ?? null;

  const handleTipPress = () => {
    setIsTipOpen((isOpen) => !isOpen);
  };

  const handleOptionChange = (optionId: string, text: string) => {
    setOptions((current) =>
      current.map((option) => (option.id === optionId ? { ...option, text } : option)),
    );
  };

  const handleOptionDelete = (optionId: string) => {
    setOptions((current) =>
      current.length > MIN_OPTION_COUNT
        ? current.filter((option) => option.id !== optionId)
        : current,
    );
  };

  const handleOptionAdd = () => {
    setOptions((current) =>
      current.length < MAX_OPTION_COUNT
        ? [...current, { id: `new-${Date.now()}`, text: '', tone: 'new' }]
        : current,
    );
  };

  // 같은 칸을 다시 누르면 닫고, 다른 칸이면 그쪽을 연다.
  const togglePicker = (picker: DeadlinePicker) => {
    if (!isPickerOpen) {
      // 닫혀 있다가 열 때는 화면에 보이던 값(다음 날로 넘긴 값)에서 고르기 시작한다.
      setPickedDeadline(deadline);
    }
    setOpenPicker(openPicker === picker ? null : picker);
  };

  const handleDatePress = () => {
    togglePicker('date');
  };

  const handleTimePress = () => {
    togglePicker('time');
  };

  const handlePickerDone = () => {
    console.log('[picker.done] 고른 값으로 확정하고 닫기');
    setOpenPicker(null);
  };

  // 고르는 도중에는 고른 값 그대로 둔다. 지난 시간이면 닫힌 뒤 deadline 계산에서 넘어간다.
  const handleSelectDate = (date: Date) => {
    setPickedDeadline((current) => withDate(current, date));
  };

  // current 는 React 가 넣어 주는 "그 순간의 최신 마감 시각"이라, 바뀐 열만 그 위에 적용한다.
  const handleTimeChange = (change: TimeWheelChange) => {
    setPickedDeadline((current) => applyTimeWheelChange(current, change));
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
    const nextDeadline = getQuickChipDeadline(key, now);
    setPickedDeadline(nextDeadline);
    setCalendarMonth({ year: nextDeadline.getFullYear(), month: nextDeadline.getMonth() });
  };

  const handleSubmitPress = () => {
    // 휠이 아직 굴러가는 중이면 지금 보이는 값으로 먼저 확정한다. 안 그러면 굴리기 전 시간이 제출된다.
    const pendingChanges = timeWheelRef.current?.commitPending() ?? [];
    let confirmedDeadline = deadline;
    for (const change of pendingChanges) {
      confirmedDeadline = applyTimeWheelChange(confirmedDeadline, change);
    }
    setPickedDeadline(confirmedDeadline);
    // 달력 · 휠을 연 채로 바로 누르면 아직 넘기기 전 값이라, 보내기 직전에 한 번 더 미룬다.
    const finalDeadline = moveToFuture(confirmedDeadline, now);
    console.log('[create.submit] 투표 생성하기', {
      topic,
      options,
      isMultipleChoice,
      deadline: finalDeadline,
    });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title={form.roomName} onBackPress={handleBackPress} />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        {isTipOpen ? (
          <FormNoticeBox
            tone="ai"
            title={form.aiNoticeTitle}
            description={form.aiNoticeDescription}
          />
        ) : null}

        <View style={styles.labelRow}>
          <Text style={styles.label}>주제</Text>
          <AiTipButton isOpen={isTipOpen} onPress={handleTipPress} />
        </View>
        <VoteInputField
          value={topic}
          placeholder="주제를 입력해주세요"
          tone="ai"
          onChangeText={setTopic}
        />

        <Text style={[styles.label, styles.sectionGap]}>선택지</Text>
        {options.map((option, index) => (
          <VoteInputField
            key={option.id}
            value={option.text}
            placeholder={option.tone === 'new' ? '새 선택지' : `${index + 1}번 선택지`}
            tone={option.tone}
            optionNumber={index + 1}
            onChangeText={(text) => handleOptionChange(option.id, text)}
            onDeletePress={() => handleOptionDelete(option.id)}
            canDelete={canDeleteOption}
          />
        ))}
        <AddOptionButton
          isMaxReached={options.length >= MAX_OPTION_COUNT}
          maxOptionCount={MAX_OPTION_COUNT}
          onPress={handleOptionAdd}
        />

        <Text style={[styles.label, styles.sectionGap]}>투표 방식</Text>
        <MultipleChoiceRow
          isEnabled={isMultipleChoice}
          isLocked={false}
          onToggle={setIsMultipleChoice}
        />

        <Text style={[styles.label, styles.sectionGap]}>마감 시간</Text>
        <DeadlineFields
          dateLabel={formatDeadlineDate(deadline)}
          timeLabel={formatDeadlineTime(deadline)}
          openPicker={openPicker}
          onDatePress={handleDatePress}
          onTimePress={handleTimePress}
        />
        {openPicker === 'date' ? (
          <DatePickerCard
            viewYear={calendarMonth.year}
            viewMonth={calendarMonth.month}
            today={now}
            selectedDate={deadline}
            onSelectDate={handleSelectDate}
            onPrevMonthPress={() => handleMonthMove(-1)}
            onNextMonthPress={() => handleMonthMove(1)}
            onDonePress={handlePickerDone}
          />
        ) : null}
        {openPicker === 'time' ? (
          <TimeWheelCard
            ref={timeWheelRef}
            hours={deadline.getHours()}
            minutes={deadline.getMinutes()}
            onChange={handleTimeChange}
            onDonePress={handlePickerDone}
          />
        ) : null}
        <ChipGroup
          chips={QUICK_CHIPS}
          selectedKey={selectedChipKey}
          onChipPress={handleQuickChipPress}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <Button label="투표 생성하기" onPress={handleSubmitPress} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingVertical: theme.space.lg,
    paddingHorizontal: theme.space.xl,
    gap: theme.space.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    ...theme.typography.body14Medium,
    color: theme.color.text.primary,
  },
  sectionGap: {
    marginTop: 10,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default VoteCreateScreen;
