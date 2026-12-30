import { useLocalSearchParams, useNavigationContainerRef, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useLeaveRoomMutation from '@/hooks/mutations/useLeaveRoomMutation';
import useRoomQuery from '@/hooks/queries/useRoomQuery';
import useCopyInviteLink from '@/hooks/useCopyInviteLink';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { theme } from '@/styles/theme';
import { formatCalendarDate } from '@/utils/formatRelativeTime';
import { goBackOrReplace } from '@/utils/goBackOrReplace';
import { isViewingRoom } from '@/utils/isViewingRoom';
import { toLoadErrorMessage } from '@/utils/toLoadErrorMessage';

const DRAWER_WIDTH = 318; // 닫혀있을 때 정도
const BACKDROP_COLOR = 'rgba(17, 17, 19, 0.4)';
const OPEN_DURATION_MS = 260;
const CLOSE_DURATION_MS = 200;
// 웹에는 네이티브 애니메이션 모듈이 없어서 JS 로 돌린다.
const SHOULD_USE_NATIVE_DRIVER = Platform.OS !== 'web';
// 오른쪽으로 이만큼만 밀거나, 이 속도보다 빠르게 살짝 튕겨도 닫는다.
const SWIPE_CLOSE_DISTANCE = 40;
const SWIPE_CLOSE_VELOCITY = 0.2;
// 스와이프로 닫을 때는 손을 뗀 순간의 손가락 속도로 이어서 빠져나간다.
// 너무 짧으면 툭 끊기고, 너무 길면 늘어지므로 이 범위 안에서만 쓴다.
const SWIPE_CLOSE_MIN_DURATION_MS = 150;
const SWIPE_CLOSE_MAX_DURATION_MS = 300;
// 천천히 밀다 놓아도 이 속도(px/ms)보다는 빠르게 빠져나간다.
const SWIPE_CLOSE_MIN_SPEED = 0.8;
const SWIPE_START_DISTANCE = 8;
// 글자가 작아서 눌리는 범위만 넓힌다.
const LEAVE_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

// 패널 열기 · 닫기 · 스와이프를 한 번만 만들어 쓴다. progress 는 0 이 닫힘, 1 이 열림.
function createDrawerController(roomId: string) {
  const progress = new Animated.Value(0);
  let isClosing = false;
  // 손가락으로 끄는 중인 현재 위치. 손을 뗀 뒤 남은 거리를 계산할 때 쓴다.
  let draggedProgress = 1;
  // 스와이프로 잡히기 전까지 이미 민 거리. 잡힌 뒤 dx 는 0 부터 다시 재므로 닫을지 정할 때 더한다.
  let swipeStartOffset = 0;
  // 스와이프로 잡은 순간의 패널 위치. 아직 모르면 null.
  let grabbedProgress: number | null = null;

  const open = () => {
    Animated.timing(progress, {
      toValue: 1,
      duration: OPEN_DURATION_MS,
      easing: Easing.bezier(0.33, 1, 0.68, 1), // ease-out-cubic
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start();
  };

  // 스와이프로 닫을 때 걸릴 시간. ease-out-cubic 은 처음 속도가 평균의 3배라,
  // 남은 거리 × 3 ÷ 손가락 속도로 잡으면 손을 뗀 순간의 속도가 그대로 이어진다.
  const getSwipeCloseDuration = (releaseSpeed: number) => {
    const remainingDistance = DRAWER_WIDTH * draggedProgress;
    const speed = Math.max(releaseSpeed, SWIPE_CLOSE_MIN_SPEED);
    const duration = (remainingDistance * 3) / speed;
    return Math.min(Math.max(duration, SWIPE_CLOSE_MIN_DURATION_MS), SWIPE_CLOSE_MAX_DURATION_MS);
  };

  // releaseSpeed: 손으로 밀다 놓은 경우의 손가락 속도. 밀던 기세가 이어지게 바로 빠르게 시작해서 감속한다.
  // 없으면(버튼 · 바깥을 눌러 닫을 때) 천천히 출발해 빠져나간다.
  const close = (releaseSpeed?: number) => {
    const isFromSwipe = releaseSpeed !== undefined;
    // 닫는 중에 또 누르면 뒤 화면(채팅방)까지 닫히므로 한 번만 처리한다.
    if (isClosing) {
      return;
    }
    isClosing = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: isFromSwipe ? getSwipeCloseDuration(releaseSpeed) : CLOSE_DURATION_MS,
      easing: isFromSwipe
        ? Easing.bezier(0.33, 1, 0.68, 1) // ease-out-cubic
        : Easing.bezier(0.32, 0, 0.67, 0), // ease-in-cubic
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start(({ finished }) => {
      // 닫히는 도중 안드로이드 뒤로가기 등으로 화면이 먼저 사라지면 finished 가 false.
      // 스와이프 중이거나, 확정적으로 취소 작업이 완료됐을 때 이동하게 한다.
      if (finished) {
        goBackOrReplace({ pathname: '/rooms/[id]', params: { id: roomId } });
      }
    });
  };

  const springBack = () => {
    draggedProgress = 1;
    Animated.spring(progress, {
      toValue: 1,
      bounciness: 0,
      useNativeDriver: SHOULD_USE_NATIVE_DRIVER,
    }).start();
  };

  const swipeResponder = PanResponder.create({
    // 가로쪽, 오른쪽으로 8px 넘겼을 때를 해당 스와이프로 판정.
    onMoveShouldSetPanResponderCapture: (_event, gesture) => {
      // 닫히는 중에 패널을 잡으면 애니메이션이 끊겨 반쯤 열린 채 멈추므로 받지 않는다.
      if (isClosing) {
        return false;
      }
      const isHorizontalSwipe =
        gesture.dx > SWIPE_START_DISTANCE && Math.abs(gesture.dx) > Math.abs(gesture.dy);
      // 패널 내부의 세로 스크롤 및 버튼은 돌려주기.
      if (isHorizontalSwipe) {
        swipeStartOffset = gesture.dx;
      }
      return isHorizontalSwipe;
    },
    // 열리거나 되돌아가는 중에도 잡을 수 있으므로, 움직임을 멈추고 그 순간의 위치를 기억한다.
    // 폰에서는 위치를 조금 늦게 알려 주므로, 그때까지는 null 로 둔다.
    onPanResponderGrant: () => {
      grabbedProgress = null;
      progress.stopAnimation((value) => {
        grabbedProgress = value;
        draggedProgress = value;
      });
    },
    // 잡은 위치에서부터 손가락을 따라 패널을 움직인다. dx 는 스와이프로 잡힌 지점부터 잰 거리다.
    // 완전히 열린 위치(1)와 닫힌 위치(0) 너머로는 가지 않는다.
    onPanResponderMove: (_event, gesture) => {
      if (isClosing || grabbedProgress === null) {
        return;
      }
      const nextProgress = grabbedProgress - gesture.dx / DRAWER_WIDTH;
      draggedProgress = Math.min(Math.max(nextProgress, 0), 1);
      progress.setValue(draggedProgress);
    },
    onPanResponderRelease: (_event, gesture) => {
      const totalDx = swipeStartOffset + gesture.dx;
      if (totalDx > SWIPE_CLOSE_DISTANCE || gesture.vx > SWIPE_CLOSE_VELOCITY) {
        close(gesture.vx);
      } else {
        springBack();
      }
    },
    // 끄는 도중에 안쪽 스크롤이 제스처를 가져가려 해도 넘기지 않는다.
    // 넘기면 손가락은 그대로인데 패널만 제자리로 튀어 돌아간다.
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: springBack,
  });

  return { progress, open, close, panHandlers: swipeResponder.panHandlers };
}

// 채팅방 정보. 채팅방 위에 오른쪽에서 밀려 들어오는 패널이다.
// 화면 전환 애니메이션은 끄고([id]/_layout.tsx), 배경 페이드 · 패널 슬라이드를 여기서 직접 움직인다.
// 패널을 오른쪽으로 밀어도 닫힌다.
// 알림 끄기는 아직 기능이 없고, AI 추가 의견 개수와 투표는 예시 내용이다.
export default function RoomInfoScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigationRef = useNavigationContainerRef();
  const { id: roomId } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data, dataUpdatedAt, isLoading, error, refetch } = useRoomQuery(roomId);
  // 이미 나간 방이면 전에 받아 둔 제목 · 멤버를 보여 주지 않는다
  const room = toAppError(error).code === 'ROOM_NOT_FOUND' ? undefined : data;
  const leaveMutation = useLeaveRoomMutation(roomId);
  const { copyInviteLink, isCopying } = useCopyInviteLink();
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [drawer] = useState(() => createDrawerController(roomId));
  const { progress } = drawer;
  const handleAiPress = () =>
    // 아래에 깔린 채팅방으로 돌아가며 AI 창을 연다. replace 하면 채팅방이 두 개 쌓인다.
    router.dismissTo({ pathname: '/rooms/[id]', params: { id: roomId, ai: '1' } });

  useEffect(() => {
    drawer.open();
  }, [drawer]);

  const handleClose = () => drawer.close();
  const handleLeavePress = () => setIsLeaveDialogOpen(true);
  const handleLeaveCancel = () => setIsLeaveDialogOpen(false);
  const handleLeaveConfirm = async () => {
    setIsLeaveDialogOpen(false);
    try {
      await leaveMutation.mutateAsync();
    } catch (leaveError) {
      // 실패 안내는 아래 leaveMutation.isError 로 보여 준다
      console.warn('[room-info] 방 나가기 실패', toAppError(leaveError), leaveError);
      return;
    }
    // 정보 패널과 그 아래 채팅방을 함께 닫고 목록으로 간다.
    // 응답을 기다리는 사이 다른 방이나 화면으로 갔으면, 보고 있는 화면을 닫지 않는다.
    if (isViewingRoom(navigationRef.getRootState(), roomId)) {
      router.dismissTo('/rooms');
    }
  };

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
            disabled={isCopying}
            onPress={() => void copyInviteLink(roomId)}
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
          {error && (
            <View style={styles.loadError}>
              <ErrorBanner message={toLoadErrorMessage(error)} onRetry={() => void refetch()} />
            </View>
          )}
          {isLoading && (
            <ActivityIndicator
              accessibilityLabel="방 정보 불러오는 중"
              color={theme.color.brand.primary}
            />
          )}

          {room && (
            <>
              <View style={styles.roomCard}>
                <Text style={styles.roomTitle}>{room.title}</Text>
                <Text style={styles.roomMeta}>
                  멤버 {room.members.length} ·{' '}
                  {formatCalendarDate(new Date(room.createdAt), new Date(dataUpdatedAt))}에 만듦
                </Text>
              </View>

              <Text style={styles.sectionLabel}>대화 상대 {room.members.length}</Text>
              {room.members.map((member) => {
                const isMe = member.id === user?.id;
                return (
                  <View key={member.id} style={styles.row}>
                    <View style={[styles.avatar, isMe && styles.avatarMe]}>
                      <Text
                        style={[styles.avatarText, isMe && styles.avatarTextMe]}
                        numberOfLines={1}
                      >
                        {member.nickname}
                      </Text>
                    </View>
                    <Text style={styles.rowText}>
                      {member.nickname}
                      {isMe && <Text style={styles.meLabel}> 나</Text>}
                    </Text>
                  </View>
                );
              })}
            </>
          )}

          <Text style={styles.sectionLabel}>AI</Text>
          <Pressable accessibilityRole="button" onPress={handleAiPress} style={styles.row}>
            <View style={styles.aiAvatar}>
              <AiIcon size={18} />
            </View>
            <Text style={styles.rowText}>AI 진행 상황</Text>
            <Text style={styles.aiCount}>3 추가 의견</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Text style={styles.sectionLabel}>모아 보기</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/vote/[voteId]',
                params: { voteId: 'open', roomId },
              })
            }
            style={styles.row}
          >
            <Text style={styles.rowText}>유니버설 날짜 투표</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </ScrollView>

        {leaveMutation.isError && (
          <View style={styles.leaveError}>
            <ErrorBanner message={ERROR_MESSAGES.roomLeaveFailed} />
          </View>
        )}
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
          <Pressable
            accessibilityRole="button"
            disabled={!room || leaveMutation.isPending}
            onPress={handleLeavePress}
            hitSlop={LEAVE_HIT_SLOP}
          >
            <Text style={[styles.leaveText, !room && styles.leaveTextDisabled]}>
              {leaveMutation.isPending ? '나가는 중…' : '방 나가기'}
            </Text>
          </Pressable>
        </View>
      </Animated.View>

      <ConfirmDialog
        isVisible={isLeaveDialogOpen}
        title="방에서 나갈까요?"
        description={'채팅방 목록에서 사라지고\n새 메시지를 받지 않아요.'}
        cancelLabel="취소"
        confirmLabel="나가기"
        cancelVariant="muted"
        confirmVariant="danger"
        onCancel={handleLeaveCancel}
        onConfirm={() => void handleLeaveConfirm()}
      />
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
  loadError: {
    marginBottom: theme.space.md,
  },
  leaveError: {
    paddingHorizontal: 20,
    paddingBottom: theme.space.md,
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
  leaveTextDisabled: {
    color: theme.color.text.placeholder,
  },
});
