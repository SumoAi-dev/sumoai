import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddPersonIcon, AiIcon } from '@/components/icons/Icons';
import Button from '@/components/ui/Button';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useJoinRoomMutation from '@/hooks/mutations/useJoinRoomMutation';
import useInviteQuery from '@/hooks/queries/useInviteQuery';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { usePendingInvite } from '@/providers/PendingInviteProvider';
import { theme } from '@/styles/theme';

const UNAVAILABLE_CODES = ['INVITE_NOT_FOUND', 'INVITE_EXPIRED', 'VALIDATION_FAILED'];

const isUnavailableError = (error: unknown) =>
  UNAVAILABLE_CODES.includes(toAppError(error).code ?? '');

export default function InviteScreen() {
  // 초대화면 관련
  // 초대링크를 눌렀을 때 향해져야 하는 화면
  // 만료되었을 때의 처리 / 로그인 안되어 있는 경우 / 로그인 되어 있는 경우로 분리해서 작업한다
  // 이미 참여한 경우

  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { isLoggedIn } = useAuth(); // 로그인 확인
  const { data: invite, error, isPending, refetch } = useInviteQuery(code);
  const joinRoom = useJoinRoomMutation(); // 방 참여하려고 할 때
  const { pendingInviteCode, savePendingInvite, clearPendingInvite } = usePendingInvite();

  // 화면 상에서 만료되는 경우
  const isUnavailable = isUnavailableError(error) || isUnavailableError(joinRoom.error);

  // 참여하고 방으로 이동
  const join = () => {
    joinRoom.mutate(code, {
      onSuccess: ({ roomId }) => router.replace(`/rooms/${encodeURIComponent(roomId)}`),
    });
  };

  // 참여하기 누른 경우
  const handleJoinPress = () => {
    if (!isLoggedIn) {
      savePendingInvite(code);
      // push 로 가면 이 화면이 밑에 남아서, 참여한 방에서 뒤로 갔을 때 초대 화면이 다시 나온다.
      router.replace('/login');
      return;
    }
    join();
  };

  // "로그인하고 참여하기"를 누르고 로그인해서 돌아왔으면 바로 참여한다.
  // 링크를 열기만 한 사람은 기억해 둔 코드가 없어서 자동으로 참여하지 않는다.
  useEffect(() => {
    if (isLoggedIn && pendingInviteCode === code) {
      clearPendingInvite(); // 먼저 지워서 한 번만 참여하게 한다
      join();
    }
  });

  // 못 쓰는 링크인지를 먼저 본다. 참여를 누르는 사이 만료되면 전에 받은 방 정보(invite)가 남아 있기 때문이다.
  const renderContent = () => {
    if (isUnavailable) {
      return (
        <>
          <Text style={styles.description}>{ERROR_MESSAGES.inviteUnavailable}</Text>
          <Button
            label="처음으로"
            variant="outline"
            onPress={() => router.replace('/')}
            style={styles.button}
          />
        </>
      );
    }
    if (isPending) {
      return <ActivityIndicator color={theme.color.text.tertiary} />;
    }
    if (!invite) {
      const message =
        toAppError(error).kind === 'network' ? ERROR_MESSAGES.network : ERROR_MESSAGES.server;
      return <ErrorBanner message={message} onRetry={() => void refetch()} />;
    }
    return (
      <>
        <View style={styles.icon}>
          <AddPersonIcon />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {invite.title}
        </Text>
        <Text style={styles.description}>멤버 {invite.memberCount}명이 함께하고 있어요</Text>
        <View style={styles.notice}>
          <AiIcon />
          <Text style={styles.noticeText}>
            이 방의 대화는 AI가 읽고 정리해요. 참여하면 이전 대화도 볼 수 있어요.
          </Text>
        </View>
        {joinRoom.isError && <ErrorBanner message={ERROR_MESSAGES.inviteJoinFailed} />}
        <Button
          label={isLoggedIn ? '참여하기' : '로그인하고 참여하기'}
          variant="dark"
          onPress={handleJoinPress}
          isDisabled={joinRoom.isPending}
          style={styles.button}
        />
      </>
    );
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.body}>{renderContent()}</View>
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
    paddingHorizontal: theme.space.xxl,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...theme.typography.title24,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  description: {
    ...theme.typography.body15,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
  notice: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: theme.space.sm,
    paddingVertical: 10,
    paddingHorizontal: theme.space.md,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primarySoft,
  },
  noticeText: {
    ...theme.typography.small12,
    flex: 1,
    color: theme.color.text.secondary,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: theme.space.sm,
  },
});
