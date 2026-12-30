import { Pressable, StyleSheet, Text, View } from 'react-native';
import ChevronLeftIcon from '@/components/ui/icons/ChevronLeftIcon';
import ChevronRightIcon from '@/components/ui/icons/ChevronRightIcon';
import PickerCard from '@/screens/vote/components/form/PickerCard';
import { WEEKDAY_LABELS, isSameDay } from '@/screens/vote/deadlineFormat';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 고를 수 없는 지난 날짜 · 넘길 수 없는 이전 달 화살표
const DISABLED_COLOR = '#cfcfd4';
const DAYS_IN_WEEK = 7;

interface DatePickerCardProps {
  // 지금 보고 있는 달 (month 는 0 부터: 0 = 1월)
  viewYear: number;
  viewMonth: number;
  today: Date;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onPrevMonthPress: () => void;
  onNextMonthPress: () => void;
  onDonePress: () => void;
}

// "날짜 선택" 달력 카드
function DatePickerCard({
  viewYear,
  viewMonth,
  today,
  selectedDate,
  onSelectDate,
  onPrevMonthPress,
  onNextMonthPress,
  onDonePress,
}: DatePickerCardProps) {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const canGoPrevMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  // 1일 앞의 빈칸 수 = 1일의 요일 (일요일 0)
  const leadingBlankCount = new Date(viewYear, viewMonth, 1).getDay();
  const dayCount = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: leadingBlankCount }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => new Date(viewYear, viewMonth, index + 1)),
  ];

  return (
    <PickerCard title="날짜 선택" onDonePress={onDonePress}>
      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이전 달"
          accessibilityState={{ disabled: !canGoPrevMonth }}
          disabled={!canGoPrevMonth}
          onPress={onPrevMonthPress}
          hitSlop={8}
        >
          <ChevronLeftIcon
            size={18}
            color={canGoPrevMonth ? theme.color.text.secondary : DISABLED_COLOR}
          />
        </Pressable>
        <Text style={styles.monthLabel}>
          {viewYear}년 {viewMonth + 1}월
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다음 달"
          onPress={onNextMonthPress}
          hitSlop={8}
        >
          <ChevronRightIcon />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {WEEKDAY_LABELS.map((label, index) => (
          <View key={label} style={styles.cell}>
            <Text style={[styles.weekday, index === 0 && styles.sunday]}>{label}</Text>
          </View>
        ))}
        {cells.map((date, index) => {
          if (date === null) {
            // 1일 앞의 빈칸은 날짜가 없어서 순서(index)를 key 로 쓴다.
            return <View key={`blank-${index}`} style={styles.cell} />;
          }
          const isPast = date < todayStart;
          const isToday = isSameDay(date, today);
          const isSelected = isSameDay(date, selectedDate);
          const isSunday = index % DAYS_IN_WEEK === 0;
          return (
            <View key={date.getDate()} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${viewMonth + 1}월 ${date.getDate()}일`}
                accessibilityState={{ selected: isSelected, disabled: isPast }}
                disabled={isPast}
                onPress={() => onSelectDate(date)}
                style={[styles.day, isToday && styles.dayToday, isSelected && styles.daySelected]}
              >
                <Text
                  style={[
                    styles.dayLabel,
                    isSunday && styles.sunday,
                    isToday && styles.dayLabelToday,
                    isPast && styles.dayLabelPast,
                    isSelected && styles.dayLabelSelected,
                  ]}
                >
                  {date.getDate()}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <Text style={styles.notice}>오늘 이전 날짜는 고를 수 없어요</Text>
    </PickerCard>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    marginTop: 10,
  },
  monthLabel: {
    ...theme.typography.body15Medium,
    color: theme.color.text.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  cell: {
    width: `${100 / DAYS_IN_WEEK}%`,
    alignItems: 'center',
    marginBottom: theme.space.xs,
  },
  weekday: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  sunday: {
    color: theme.color.status.error,
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    borderWidth: 1,
    borderColor: theme.color.text.primary,
  },
  daySelected: {
    borderWidth: 0,
    backgroundColor: theme.color.brand.primary,
  },
  dayLabel: {
    ...theme.typography.body14,
    color: theme.color.text.primary,
  },
  dayLabelToday: {
    ...theme.typography.body14Medium,
    color: theme.color.text.primary,
  },
  dayLabelPast: {
    color: DISABLED_COLOR,
  },
  dayLabelSelected: {
    ...theme.typography.body14SemiBold,
    color: theme.color.text.onDark,
  },
  notice: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
    marginTop: theme.space.xs,
  },
});

export default DatePickerCard;
