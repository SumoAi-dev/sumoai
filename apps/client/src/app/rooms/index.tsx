import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomNav from '@/components/chat-room/BottomNav';
import RoomListItem from '@/components/chat-room/RoomListItem';
import { ChatBubbleIcon, SearchIcon } from '@/components/icons/Icons';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useRoomsQuery from '@/hooks/queries/useRoomsQuery';
import { toAppError } from '@/lib/appError';
import { queryKeys } from '@/lib/queryKeys';
import { theme } from '@/styles/theme';

function toErrorMessage(error: unknown): string {
  switch (toAppError(error).kind) {
    case 'network':
      return ERROR_MESSAGES.network;
    case 'auth':
      return ERROR_MESSAGES.sessionExpired;
    default:
      return ERROR_MESSAGES.server;
  }
}

// 채팅방 목록. 방이 없으면 처음 화면(새 채팅방 만들기 안내)을 보여 준다.
export default function RoomsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, dataUpdatedAt, error, isLoading, refetch } = useRoomsQuery();
  const rooms = data?.rooms ?? [];
  const listedAt = new Date(dataUpdatedAt); // 목록을 받은 시각. 다시 받을 때마다 "5분 전" 도 새로 센다
  const hasRooms = rooms.length > 0; // 방 있는지 없는지

  // 채팅방에서 돌아오면 마지막 메시지와 안 읽은 개수가 바뀌었을 수 있어서 다시 받는다.
  useFocusEffect(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.all() });
    }, [queryClient]),
  );

  const handleRetry = () => void refetch();
  const handleNewRoomPress = () => router.push('/rooms/new'); // 버튼 누르면 실행될 것
  // 방 하나를 누르면 그 방의 채팅방으로 이동
  const handleRoomPress = (roomId: string) =>
    router.push({ pathname: '/rooms/[id]', params: { id: roomId } });
  const handleMyInfoPress = () => router.dismissTo('/my-info');

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>채팅</Text>
        <View style={styles.headerActions}>
          {hasRooms && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="방 검색"
              style={styles.searchButton}
            >
              <SearchIcon />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="새 채팅방 만들기"
            onPress={handleNewRoomPress}
            style={styles.addButton}
          >
            <Text style={styles.addButtonText}>+</Text>
          </Pressable>
        </View>
      </View>

      {error && (
        <View style={styles.error}>
          <ErrorBanner message={toErrorMessage(error)} onRetry={handleRetry} />
        </View>
      )}

      {isLoading && (
        <View style={styles.empty}>
          <ActivityIndicator
            accessibilityLabel="채팅방 불러오는 중"
            color={theme.color.brand.primary}
          />
        </View>
      )}

      {hasRooms && (
        <FlatList
          data={rooms}
          keyExtractor={(room) => room.id}
          renderItem={({ item }) => (
            <RoomListItem room={item} now={listedAt} onPress={handleRoomPress} />
          )}
          contentContainerStyle={styles.list}
        />
      )}

      {/* 불러오는 중이거나 실패했을 때는 방이 없다고 보여 주지 않는다. */}
      {!hasRooms && !isLoading && !error && (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <ChatBubbleIcon />
          </View>
          <Text style={styles.emptyTitle}>채팅방을 만들어 보세요</Text>
          <Text style={styles.emptyDescription}>MoAI와 같이 대화해요</Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleNewRoomPress}
            style={styles.emptyButton}
          >
            <Text style={styles.emptyButtonPlus}>+</Text>
            <Text style={styles.emptyButtonText}>새 채팅방 만들기</Text>
          </Pressable>
          <Text style={styles.emptyHint}>
            초대 링크를 받았다면 링크를 눌러 바로 들어갈 수 있어요.
          </Text>
        </View>
      )}

      {/* 방 목록이 없는 동안에도 탭 바를 화면 아래에 둔다. */}
      {!hasRooms && error && <View style={styles.spacer} />}

      <BottomNav onMyInfoPress={handleMyInfoPress} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.xl,
  },
  title: {
    ...theme.typography.display28,
    color: theme.color.text.primary,
  },
  headerActions: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  searchButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 22,
    lineHeight: 24,
    color: theme.color.text.onDark,
  },
  error: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
  spacer: {
    flex: 1,
  },
  list: {
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.xl,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: theme.space.xxl,
    paddingBottom: 40,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...theme.typography.title18,
    marginTop: 4,
    color: theme.color.text.primary,
  },
  emptyDescription: {
    ...theme.typography.body14,
    color: theme.color.text.tertiary,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 46,
    marginTop: 10,
    paddingHorizontal: 22,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.text.primary,
  },
  emptyButtonPlus: {
    fontSize: 18,
    lineHeight: 20,
    color: theme.color.text.onDark,
  },
  emptyButtonText: {
    ...theme.typography.body15Medium,
    color: theme.color.text.onDark,
  },
  emptyHint: {
    ...theme.typography.small12,
    marginTop: 6,
    textAlign: 'center',
    textDecorationLine: 'underline',
    color: theme.color.text.placeholder,
  },
});
