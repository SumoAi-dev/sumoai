import { useState } from 'react';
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
  const [deadline, setDeadline] = useState(form.deadline);
  const [openPicker, setOpenPicker] = useState<DeadlinePicker | null>(null);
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

  const handleDatePress = () => {
    setOpenPicker((picker) => (picker === 'date' ? null : 'date'));
  };

  const handleTimePress = () => {
    setOpenPicker((picker) => (picker === 'time' ? null : 'time'));
  };

  const handlePickerDone = () => {
    console.log('[picker.done] 고른 값으로 확정하고 닫기');
    setOpenPicker(null);
  };

  // 마감이 지금보다 이전이 되면 같은 시각으로 다음 날로 미룬다. (예: 오늘을 골랐는데 시각이 이미 지남)
  const handleSelectDate = (date: Date) => {
    setDeadline((current) => moveToFuture(withDate(current, date), now));
  };

  // current 는 React 가 넣어 주는 "그 순간의 최신 마감 시각"이라, 바뀐 열만 그 위에 적용한다.
  const handleTimeChange = (change: TimeWheelChange) => {
    setDeadline((current) => moveToFuture(applyTimeWheelChange(current, change), now));
  };

  const handleMonthMove = (step: number) => {
    setCalendarMonth(({ year, month }) => {
      const next = new Date(year, month + step, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleQuickChipPress = (key: QuickChipKey) => {
    const nextDeadline = getQuickChipDeadline(key, now);
    setDeadline(nextDeadline);
    setCalendarMonth({ year: nextDeadline.getFullYear(), month: nextDeadline.getMonth() });
  };

  const handleSubmitPress = () => {
    console.log('[create.submit] 투표 생성하기', { topic, options, isMultipleChoice, deadline });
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
