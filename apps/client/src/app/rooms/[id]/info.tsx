import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiIcon, CloseIcon, LinkIcon } from '@/components/icons/Icons';
import { sampleMembers, findSampleRoom } from '@/mocks/chatRoomMock';
import { theme } from '@/styles/theme';

const DRAWER_WIDTH = 318;
const BACKDROP_COLOR = 'rgba(17, 17, 19, 0.4)';
const OPEN_DURATION_MS = 260;
const CLOSE_DURATION_MS = 200;
// 웹에는 네이티브 애니메이션 모듈이 없어서 JS 로 돌린다.
const SHOULD_USE_NATIVE_DRIVER = Platform.OS !== 'web';
// 오른쪽으로 이만큼(패널 너비의 1/3) 끌거나, 이 속도보다 빠르게 튕기면 닫는다.
const SWIPE_CLOSE_DISTANCE = DRAWER_WIDTH / 3;
const SWIPE_CLOSE_VELOCITY = 0.5;
// 이 거리 넘게 가로로 움직여야 스와이프로 본다. 탭 · 세로 스크롤과 헷갈리지 않게 한다.
const SWIPE_START_DISTANCE = 8;

// 패널 열기 · 닫기 · 스와이프를 한 번만 만들어 쓴다. progress 는 0 이 닫힘, 1 이 열림.
function createDrawerController() {
  const progress = new Animated.Value(0);
  let isClosing = false;

  const open = () => {
    Animated.timing(progress, {
      toValue: 1,
      duration: OPEN_DURATION_MS,
      easing: Easing.bezier(0.33, 1, 0.68, 1), // ease-out-cubic
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start();
  };

  const close = () => {
    // 닫는 중에 또 누르면 뒤 화면(채팅방)까지 닫히므로 한 번만 처리한다.
    if (isClosing) {
      return;
    }
    isClosing = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: CLOSE_DURATION_MS,
      easing: Easing.bezier(0.32, 0, 0.67, 0), // ease-in-cubic
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start(() => router.back());
  };

  const springBack = () => {
    Animated.spring(progress, {
      toValue: 1,
      bounciness: 0,
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start();
  };

  const swipeResponder = PanResponder.create({
    // 안쪽 스크롤 · 버튼보다 먼저 가로 스와이프를 잡는다.
    onMoveShouldSetPanResponderCapture: (_event, gesture) =>
      gesture.dx > SWIPE_START_DISTANCE && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    // 손가락을 따라 패널을 움직인다. 왼쪽(열린 위치 너머)으로는 가지 않는다.
    onPanResponderMove: (_event, gesture) => {
      progress.setValue(1 - Math.max(gesture.dx, 0) / DRAWER_WIDTH);
    },
    onPanResponderRelease: (_event, gesture) => {
      if (gesture.dx > SWIPE_CLOSE_DISTANCE || gesture.vx > SWIPE_CLOSE_VELOCITY) {
        close();
      } else {
        springBack();
      }
    },
    onPanResponderTerminate: springBack,
  });

  return { progress, open, close, panHandlers: swipeResponder.panHandlers };
}

// 채팅방 정보. 채팅방 위에 오른쪽에서 밀려 들어오는 패널이다.
// 화면 전환 애니메이션은 끄고(_layout.tsx), 배경 페이드 · 패널 슬라이드를 여기서 직접 움직인다.
// 패널을 오른쪽으로 밀어도 닫힌다.
// 초대 링크 복사 · 알림 끄기 · 방 나가기는 아직 기능이 없다.
export default function RoomInfoScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const room = findSampleRoom(id);
  const [drawer] = useState(createDrawerController);
  const { progress } = drawer;

  useEffect(() => {
    drawer.open();
  }, [drawer]);

  const handleClose = () => drawer.close();

  const drawerTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [DRAWER_WIDTH, 0],
  });

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable accessibilityLabel="닫기" onPress={handleClose} style={styles.backdropPress} />
      </Animated.View>

      <Animated.View
        style={[
          styles.drawer,
          { paddingTop: insets.top, transform: [{ translateX: drawerTranslateX }] },
        ]}
        {...drawer.panHandlers}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>채팅방 정보</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="초대 링크 복사"
            style={styles.circleButton}
          >
            <LinkIcon size={16} color={theme.color.text.primary} strokeWidth={2.2} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="닫기"
            onPress={handleClose}
            style={styles.circleButton}
          >
            <CloseIcon />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.roomCard}>
            <Text style={styles.roomTitle}>{room.title}</Text>
            <Text style={styles.roomMeta}>멤버 {sampleMembers.length} · 12월 13일에 만듦</Text>
          </View>

          <Text style={styles.sectionLabel}>대화 상대 {sampleMembers.length}</Text>
          {sampleMembers.map((member) => (
            <View key={member.id} style={styles.row}>
              <View style={[styles.avatar, member.isMe && styles.avatarMe]}>
                <Text style={[styles.avatarText, member.isMe && styles.avatarTextMe]}>
                  {member.name}
                </Text>
              </View>
              <Text style={styles.rowText}>
                {member.name}
                {member.isMe && <Text style={styles.meLabel}> 나</Text>}
              </Text>
            </View>
          ))}

          <Text style={styles.sectionLabel}>AI</Text>
          <Pressable accessibilityRole="button" style={styles.row}>
            <View style={styles.aiAvatar}>
              <AiIcon size={18} />
            </View>
            <Text style={styles.rowText}>AI 진행 상황</Text>
            <Text style={styles.aiCount}>3 추가 의견</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Text style={styles.sectionLabel}>모아 보기</Text>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.lg) }]}>
          <View style={styles.notification}>
            <View
              accessibilityRole="switch"
              accessibilityState={{ checked: true }}
              style={styles.switchTrack}
            >
              <View style={styles.switchThumb} />
            </View>
            <Text style={styles.notificationText}>알림</Text>
          </View>
          <Pressable accessibilityRole="button">
            <Text style={styles.leaveText}>방 나가기</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BACKDROP_COLOR,
  },
  backdropPress: {
    flex: 1,
  },
  drawer: {
    width: DRAWER_WIDTH,
    backgroundColor: theme.color.bg.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    paddingRight: theme.space.lg,
    paddingBottom: 10,
    paddingLeft: 20,
  },
  headerTitle: {
    ...theme.typography.title17,
    flex: 1,
    color: theme.color.text.primary,
  },
  circleButton: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
  },
  roomCard: {
    paddingVertical: 14,
    paddingHorizontal: theme.space.lg,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    borderRadius: theme.radius.md,
  },
  roomTitle: {
    ...theme.typography.body16SemiBold,
    color: theme.color.text.primary,
  },
  roomMeta: {
    ...theme.typography.small12,
    marginTop: 2,
    color: theme.color.text.tertiary,
  },
  sectionLabel: {
    ...theme.typography.small12Medium,
    marginTop: theme.space.lg,
    marginBottom: 2,
    color: theme.color.text.tertiary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    minHeight: 50,
    paddingVertical: 4,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMe: {
    backgroundColor: theme.color.text.primary,
  },
  avatarText: {
    ...theme.typography.tiny11,
    color: theme.color.text.secondary,
  },
  avatarTextMe: {
    color: theme.color.text.onDark,
  },
  rowText: {
    ...theme.typography.body15,
    flex: 1,
    color: theme.color.text.primary,
  },
  meLabel: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  aiAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiCount: {
    ...theme.typography.small12,
    marginRight: 2,
    color: theme.color.brand.primary,
  },
  chevron: {
    fontSize: 18,
    color: theme.color.icon.muted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.space.md,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  notification: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
  },
  switchTrack: {
    width: 36,
    height: 22,
    borderRadius: 11,
    backgroundColor: theme.color.brand.primary,
  },
  switchThumb: {
    position: 'absolute',
    top: 2,
    left: 16,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.color.bg.surface,
  },
  notificationText: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
  },
  leaveText: {
    ...theme.typography.body14,
    color: theme.color.status.error,
  },
});
