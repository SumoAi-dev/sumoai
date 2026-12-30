import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from 'react-native';
import PickerCard from '@/screens/vote/components/form/PickerCard';
import { withTime } from '@/screens/vote/deadlineFormat';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 가운데에서 두 칸 떨어진 흐린 숫자
const FAR_COLOR = '#cfcfd4';
const ROW_HEIGHT = 40;
// 가운데 줄 위아래로 보이는 줄 수. 5줄(200) 중 가운데가 고른 값이다.
const VISIBLE_SIDE_ROWS = 2;
const WHEEL_HEIGHT = ROW_HEIGHT * (VISIBLE_SIDE_ROWS * 2 + 1);
// 웹은 스크롤이 멈췄다는 이벤트가 없어서, 이 시간 동안 스크롤이 없으면 멈춘 것으로 본다.
const WEB_SCROLL_END_DELAY_MS = 120;
// 폰에서 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간. 시작되면 취소된다.
const NATIVE_DRAG_END_DELAY_MS = 150;
// 코드가 스스로 굴린 스크롤을 "선택 아님"으로 보는 최대 시간 (애니메이션 길이보다 넉넉히)
const PROGRAMMATIC_SCROLL_TIMEOUT_MS = 500;

const MERIDIEM_ITEMS = ['오전', '오후'];
const HOUR_ITEMS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTE_STEP = 10;
const MINUTE_ITEMS = Array.from({ length: 60 / MINUTE_STEP }, (_, index) =>
  String(index * MINUTE_STEP).padStart(2, '0'),
);

// 휠은 "시 · 분 전체"가 아니라 "어느 열이 몇 번째 줄로 바뀌었는지"만 알린다.
// 실제 시각 계산은 받는 쪽이 최신 시각에 applyTimeWheelChange 로 한다.
// 그래야 늦게 도착한 알림(웹의 스크롤 멈춤 타이머)이 다른 열에서 방금 고른 값을 덮어쓰지 않는다.
export type TimeWheelChange =
  | { column: 'meridiem'; index: number }
  | { column: 'hour'; index: number }
  | { column: 'minute'; index: number };

// 최신 시각(date)에 바뀐 열 하나만 적용한다. 예) 22:00 + { minute, 1 } → 22:10
export function applyTimeWheelChange(date: Date, change: TimeWheelChange): Date {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  if (change.column === 'meridiem') {
    // 오전(0) · 오후(1) 만 바꾸고 시는 그대로. 예) 오후 9시(21) → 오전 9시(9)
    return withTime(date, change.index * 12 + (hours % 12), minutes);
  }
  if (change.column === 'hour') {
    // 오전 · 오후는 그대로 두고 시만 바꾼다. 줄 번호 0 = 1시, 11 = 12시(0시 · 12시)
    const meridiemOffset = hours < 12 ? 0 : 12;
    return withTime(date, meridiemOffset + ((change.index + 1) % 12), minutes);
  }
  return withTime(date, hours, change.index * MINUTE_STEP);
}

// 휠은 완전히 멈춰야 고른 값을 onChange 로 알린다. 아직 굴러가는 중에 다른 버튼이 눌렸을 때 쓴다.
export interface TimeWheelHandle {
  // 굴러가던 열을 지금 가운데 줄로 확정하고, 바뀐 내용을 돌려준다. 예) 투표 생성하기
  commitPending: () => TimeWheelChange[];
  // 굴러가던 선택을 버린다. 예) 빠른 칩으로 마감을 통째로 바꿀 때
  discardPending: () => void;
}

interface TimeWheelCardProps {
  ref?: Ref<TimeWheelHandle>;
  // 0 ~ 23
  hours: number;
  // 10 분 단위
  minutes: number;
  onChange: (change: TimeWheelChange) => void;
  onDonePress: () => void;
}

// "시간 선택" 휠 카드 (오전/오후 · 시 · 분)
function TimeWheelCard({ ref, hours, minutes, onChange, onDonePress }: TimeWheelCardProps) {
  const meridiemRef = useRef<WheelColumnHandle>(null);
  const hourRef = useRef<WheelColumnHandle>(null);
  const minuteRef = useRef<WheelColumnHandle>(null);

  useImperativeHandle(ref, () => ({
    commitPending: () => {
      const changes: TimeWheelChange[] = [];
      const meridiem = meridiemRef.current?.commitPending() ?? null;
      const hour = hourRef.current?.commitPending() ?? null;
      const minute = minuteRef.current?.commitPending() ?? null;
      if (meridiem !== null) {
        changes.push({ column: 'meridiem', index: meridiem });
      }
      if (hour !== null) {
        changes.push({ column: 'hour', index: hour });
      }
      if (minute !== null) {
        changes.push({ column: 'minute', index: minute });
      }
      return changes;
    },
    discardPending: () => {
      meridiemRef.current?.discardPending();
      hourRef.current?.discardPending();
      minuteRef.current?.discardPending();
    },
  }));

  const meridiemIndex = hours < 12 ? 0 : 1;
  const hourIndex = (hours % 12 === 0 ? 12 : hours % 12) - 1;
  const minuteIndex = Math.round(minutes / MINUTE_STEP) % MINUTE_ITEMS.length;

  return (
    <PickerCard title="시간 선택" onDonePress={onDonePress}>
      <View style={styles.wheel}>
        <View style={styles.highlight} />
        <View style={styles.columns}>
          <WheelColumn
            ref={meridiemRef}
            items={MERIDIEM_ITEMS}
            selectedIndex={meridiemIndex}
            width={72}
            accessibilityLabel="오전 오후"
            onSelect={(index) => onChange({ column: 'meridiem', index })}
          />
          <WheelColumn
            ref={hourRef}
            items={HOUR_ITEMS}
            selectedIndex={hourIndex}
            width={64}
            accessibilityLabel="시"
            onSelect={(index) => onChange({ column: 'hour', index })}
          />
          <View style={styles.colon}>
            <Text style={styles.colonLabel}>:</Text>
          </View>
          <WheelColumn
            ref={minuteRef}
            items={MINUTE_ITEMS}
            selectedIndex={minuteIndex}
            width={64}
            accessibilityLabel="분"
            onSelect={(index) => onChange({ column: 'minute', index })}
          />
        </View>
      </View>
      <Text style={styles.notice}>분은 10분 단위로 골라요</Text>
    </PickerCard>
  );
}

interface WheelColumnHandle {
  // 굴러가던 선택이 없으면 null
  commitPending: () => number | null;
  discardPending: () => void;
}

interface WheelColumnProps {
  ref: Ref<WheelColumnHandle>;
  items: string[];
  selectedIndex: number;
  width: number;
  accessibilityLabel: string;
  onSelect: (index: number) => void;
}

type Timer = ReturnType<typeof setTimeout>;

// 손가락으로 굴리는 한 줄 휠.
// - snapToInterval 로 한 줄(40) 단위로 딱 맞춰 멈춘다.
// - 굴리는 동안 스크롤 위치(scrollY)에 맞춰 글자 크기 · 진하기를 계속 바꾼다.
// - "사용자가 굴려서" 멈춘 위치 ÷ 40 = 고른 줄 번호.
//   코드가 스스로 굴린 스크롤(바깥 값 반영 · 줄 맞추기)은 선택으로 치지 않는다.
// - 아직 반영하지 않은 선택이 있는데 휠이 닫히면("완료" · 닫기), 닫히는 순간 가운데 줄을 반영한다.
function WheelColumn({
  ref,
  items,
  selectedIndex,
  width,
  accessibilityLabel,
  onSelect,
}: WheelColumnProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrollY] = useState(() => new Animated.Value(selectedIndex * ROW_HEIGHT));
  // 폰: 스크롤 위치를 네이티브 쪽에서 바로 scrollY 에 연결한다 (JS 를 거치지 않아 매끄럽다).
  const [nativeScrollHandler] = useState(() =>
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
      useNativeDriver: true,
    }),
  );

  // 마지막으로 본 스크롤 위치 (웹 · 폰 공통). 닫힐 때 이 위치의 줄을 반영한다.
  const lastOffsetY = useRef(selectedIndex * ROW_HEIGHT);
  // 사용자가 굴렸는데 아직 반영하지 않은 선택이 있는지
  const hasPendingSelection = useRef(false);
  // "멈췄다"고 볼 때까지 기다리는 타이머 (웹: 스크롤 사이 간격, 폰: 손을 뗐는데 관성이 없을 때)
  const settleTimer = useRef<Timer | null>(null);
  // 코드가 스스로 굴리는 중이면 그 목표 위치. 이 동안의 스크롤은 선택으로 치지 않는다.
  const programmaticTargetY = useRef<number | null>(null);
  const programmaticTimer = useRef<Timer | null>(null);
  const lastIndexRef = useRef(items.length - 1);

  // 스크롤 위치 → 줄 번호 (맨 위 · 맨 아래를 넘지 않게)
  const toIndex = (offsetY: number) =>
    Math.min(items.length - 1, Math.max(0, Math.round(offsetY / ROW_HEIGHT)));

  const clearSettleTimer = () => {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  };

  // 지금 위치의 줄을 선택으로 반영한다.
  const commitAt = (offsetY: number) => {
    clearSettleTimer();
    hasPendingSelection.current = false;
    const index = toIndex(offsetY);
    latestRef.current.onSelect(index);
    // 칸 사이에 걸쳐 멈췄으면 그 줄로 맞춘다.
    if (Math.abs(offsetY - index * ROW_HEIGHT) >= 1) {
      latestRef.current.scrollToIndex(index);
    }
  };

  const scheduleCommit = (offsetY: number, delayMs: number) => {
    clearSettleTimer();
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      commitAt(offsetY);
    }, delayMs);
  };

  // 코드가 스스로 그 줄로 굴린다. 이 스크롤은 사용자 선택이 아니라고 표시해 둔다.
  const scrollToIndex = (index: number) => {
    const targetY = index * ROW_HEIGHT;
    programmaticTargetY.current = targetY;
    if (programmaticTimer.current) {
      clearTimeout(programmaticTimer.current);
    }
    // 이미 그 위치라 스크롤 이벤트가 안 오거나, 애니메이션이 늦게 끝나는 경우를 대비해 잠시 뒤 표시를 푼다.
    // 그때 목표 위치가 아니면 사용자가 그 사이에 굴린 것이므로 선택 대기로 돌린다.
    programmaticTimer.current = setTimeout(() => {
      programmaticTimer.current = null;
      programmaticTargetY.current = null;
      if (Math.abs(lastOffsetY.current - targetY) >= 1) {
        hasPendingSelection.current = true;
        if (Platform.OS === 'web') {
          scheduleCommit(lastOffsetY.current, WEB_SCROLL_END_DELAY_MS);
        }
      }
    }, PROGRAMMATIC_SCROLL_TIMEOUT_MS);
    scrollRef.current?.scrollTo({ y: targetY, animated: true });
  };

  // 스크롤 위치가 바뀔 때마다 불린다 (폰은 네이티브가 알려 주고, 웹은 handleWebScroll 이 넣어 준다).
  const handleScrollValue = (offsetY: number) => {
    lastOffsetY.current = offsetY;
    const targetY = programmaticTargetY.current;
    if (targetY !== null) {
      // 코드가 굴리는 중: 목표에 닿으면 표시만 풀고, 선택으로 치지 않는다.
      if (Math.abs(offsetY - targetY) < 1) {
        programmaticTargetY.current = null;
      }
      return;
    }
    hasPendingSelection.current = true;
    // 웹은 "멈췄다" 신호가 없어서, 잠깐 스크롤이 없으면 멈춘 것으로 본다.
    if (Platform.OS === 'web') {
      scheduleCommit(offsetY, WEB_SCROLL_END_DELAY_MS);
    }
  };

  // 정리 코드 · 리스너 · 타이머는 처음 만든 함수를 기억하므로, 최신 함수를 ref 에 두고 꺼내 쓴다.
  const latestRef = useRef({ onSelect, handleScrollValue, scrollToIndex });
  useEffect(() => {
    latestRef.current = { onSelect, handleScrollValue, scrollToIndex };
  });

  // scrollY 가 바뀔 때마다 위치를 받는다. 폰에서 네이티브가 움직이는 값도 addListener 로 받을 수 있다.
  useEffect(() => {
    const listenerId = scrollY.addListener(({ value }) => {
      latestRef.current.handleScrollValue(value);
    });
    return () => scrollY.removeListener(listenerId);
  }, [scrollY]);

  // 바깥에서 값이 바뀌면 (예: 다른 열을 굴려서 시간이 바뀜) 그 줄로 굴려 맞춘다.
  useEffect(() => {
    latestRef.current.scrollToIndex(selectedIndex);
  }, [selectedIndex]);

  // 휠이 사라질 때("완료" · 시간 칸 다시 눌러 닫기) 반영 안 된 선택이 있으면 지금 가운데 줄을 반영한다.
  useEffect(
    () => () => {
      if (settleTimer.current) {
        clearTimeout(settleTimer.current);
      }
      if (programmaticTimer.current) {
        clearTimeout(programmaticTimer.current);
      }
      if (!hasPendingSelection.current) {
        return;
      }
      const index = Math.round(lastOffsetY.current / ROW_HEIGHT);
      latestRef.current.onSelect(Math.min(lastIndexRef.current, Math.max(0, index)));
    },
    [],
  );

  // 웹: 네이티브 연결이 없어서 직접 scrollY 를 바꾼다. 위 리스너가 handleScrollValue 를 부른다.
  const handleWebScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.setValue(event.nativeEvent.contentOffset.y);
  };

  // 폰: 손가락을 대면 코드가 굴리던 스크롤보다 사용자가 우선이다.
  const handleScrollBeginDrag = () => {
    programmaticTargetY.current = null;
    clearSettleTimer();
  };

  // 폰: 손을 뗐을 때. 관성으로 더 굴러가면 onMomentumScrollBegin 에서 이 타이머를 취소한다.
  // (Android 는 천천히 끌다 줄에 맞춰 놓으면 관성 이벤트가 아예 안 올 수 있다.)
  const handleScrollEndDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS !== 'web') {
      scheduleCommit(event.nativeEvent.contentOffset.y, NATIVE_DRAG_END_DELAY_MS);
    }
  };

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (hasPendingSelection.current) {
      commitAt(event.nativeEvent.contentOffset.y);
    }
  };

  // 굴러가던 것을 멈추고 그 줄로 맞춘다. 이 뒤로 늦게 오는 스크롤은 선택으로 치지 않는다.
  const stopAt = (index: number) => {
    clearSettleTimer();
    hasPendingSelection.current = false;
    scrollToIndex(index);
  };

  useImperativeHandle(ref, () => ({
    commitPending: () => {
      if (!hasPendingSelection.current) {
        return null;
      }
      const index = toIndex(lastOffsetY.current);
      stopAt(index);
      return index;
    },
    discardPending: () => {
      if (hasPendingSelection.current) {
        stopAt(selectedIndex);
      }
    },
  }));

  const handleRowPress = (index: number) => {
    stopAt(index);
    onSelect(index);
  };

  return (
    <Animated.ScrollView
      ref={scrollRef}
      accessibilityLabel={accessibilityLabel}
      style={{ width, height: WHEEL_HEIGHT }}
      contentOffset={{ x: 0, y: selectedIndex * ROW_HEIGHT }}
      snapToInterval={ROW_HEIGHT}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      // Android 에서 폼 전체 스크롤 대신 이 휠이 굴러가게 한다.
      nestedScrollEnabled
      scrollEventThrottle={16}
      onScroll={Platform.OS === 'web' ? handleWebScroll : nativeScrollHandler}
      onScrollBeginDrag={handleScrollBeginDrag}
      onScrollEndDrag={handleScrollEndDrag}
      onMomentumScrollBegin={clearSettleTimer}
      onMomentumScrollEnd={handleMomentumScrollEnd}
    >
      <View style={styles.spacer} />
      {items.map((item, index) => {
        const center = index * ROW_HEIGHT;
        const inputRange = [
          center - ROW_HEIGHT * 2,
          center - ROW_HEIGHT,
          center,
          center + ROW_HEIGHT,
          center + ROW_HEIGHT * 2,
        ];
        // 글자 크기: 가운데 18 → 한 칸 16 → 두 칸 14 (18 기준 비율)
        const scale = scrollY.interpolate({
          inputRange,
          outputRange: [14 / 18, 16 / 18, 1, 16 / 18, 14 / 18],
          extrapolate: 'clamp',
        });
        // 가운데 굵은 글자와 바깥 보통 글자를 겹쳐 두고, 위치에 따라 서로 바꿔 보인다.
        const centerOpacity = scrollY.interpolate({
          inputRange: [center - ROW_HEIGHT, center, center + ROW_HEIGHT],
          outputRange: [0, 1, 0],
          extrapolate: 'clamp',
        });
        const sideOpacity = scrollY.interpolate({
          inputRange,
          outputRange: [0, 1, 0, 1, 0],
          extrapolate: 'clamp',
        });
        const farOpacity = scrollY.interpolate({
          inputRange,
          outputRange: [1, 0, 0, 0, 1],
          extrapolate: 'clamp',
        });
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityLabel={item}
            accessibilityState={{ selected: index === selectedIndex }}
            onPress={() => handleRowPress(index)}
            style={styles.row}
          >
            <Animated.View style={[styles.rowInner, { transform: [{ scale }] }]}>
              <Animated.Text style={[styles.rowLabel, styles.sideLabel, { opacity: sideOpacity }]}>
                {item}
              </Animated.Text>
              <Animated.Text style={[styles.rowLabel, styles.farLabel, { opacity: farOpacity }]}>
                {item}
              </Animated.Text>
              <Animated.Text
                style={[styles.rowLabel, styles.centerLabel, { opacity: centerOpacity }]}
              >
                {item}
              </Animated.Text>
            </Animated.View>
          </Pressable>
        );
      })}
      <View style={styles.spacer} />
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  wheel: {
    marginTop: theme.space.sm,
    height: WHEEL_HEIGHT,
    overflow: 'hidden',
  },
  highlight: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ROW_HEIGHT * VISIBLE_SIDE_ROWS,
    height: ROW_HEIGHT,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primarySoft,
  },
  columns: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  colon: {
    width: 12,
    height: WHEEL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colonLabel: {
    ...theme.typography.title18,
    color: theme.color.text.primary,
  },
  spacer: {
    height: ROW_HEIGHT * VISIBLE_SIDE_ROWS,
  },
  row: {
    height: ROW_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    position: 'absolute',
    fontSize: 18,
    lineHeight: 24,
  },
  centerLabel: {
    position: 'relative',
    fontFamily: theme.typography.title18.fontFamily,
    color: theme.color.text.primary,
  },
  sideLabel: {
    fontFamily: theme.typography.body15.fontFamily,
    color: theme.color.text.placeholder,
  },
  farLabel: {
    fontFamily: theme.typography.body15.fontFamily,
    color: FAR_COLOR,
  },
  notice: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
});

export default TimeWheelCard;
