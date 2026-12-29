import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChatRoomMessage } from '@/components/chat-room/chatRoomMessage';
import { CopyIcon, ReportIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

interface MessageItemProps {
  message: ChatRoomMessage;
  onReportPress: (message: ChatRoomMessage) => void;
  onAiActionPress?: () => void;
  // 보내지 못한 내 메시지를 다시 보낸다
  onRetryPress?: (messageId: string) => void;
}

// 다른 사람 · AI 메시지 오른쪽 위에 붙는 복사 · 신고 버튼. 복사는 아직 기능이 없다.
function MessageTools({ onReportPress }: { onReportPress: () => void }) {
  return (
    <View style={styles.tools}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="메시지 복사하기"
        style={styles.toolButton}
      >
        <CopyIcon />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="메시지 신고하기"
        onPress={onReportPress}
        style={styles.toolButton}
      >
        <ReportIcon />
      </Pressable>
    </View>
  );
}

function MessageItem({ message, onReportPress, onAiActionPress, onRetryPress }: MessageItemProps) {
  const handleReportPress = () => onReportPress(message);

  switch (message.type) {
    case 'member':
      return (
        <View style={styles.memberRow}>
          <MessageTools onReportPress={handleReportPress} />
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{message.author}</Text>
          </View>
          <View style={styles.memberBody}>
            <Text style={styles.meta}>
              {message.author} · {message.time}
            </Text>
            <Text style={styles.memberText}>{message.text}</Text>
          </View>
        </View>
      );
    case 'mine':
      return (
        <View style={styles.mineRow}>
          <View style={styles.mineBubble}>
            <Text style={styles.mineText}>{message.text}</Text>
          </View>
          {message.status === 'sending' && <Text style={styles.sendStatus}>보내는 중</Text>}
          {message.status === 'failed' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => onRetryPress?.(message.id)}
              hitSlop={8}
            >
              <Text style={[styles.sendStatus, styles.sendFailed]}>
                보내지 못했어요 · 다시 보내기
              </Text>
            </Pressable>
          )}
        </View>
      );
    case 'aiStatus':
      return (
        <View style={styles.statusRow}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{message.text}</Text>
          </View>
        </View>
      );
    case 'notice':
      return <Text style={styles.notice}>{message.text}</Text>;
    // 남은 경우는 AI 메시지
    default:
      return (
        <View style={styles.aiRow}>
          <View style={[styles.avatar, styles.aiAvatar]}>
            <Text style={[styles.avatarText, styles.aiAvatarText]}>AI</Text>
          </View>
          <View style={styles.aiCard}>
            <MessageTools onReportPress={handleReportPress} />
            <Text style={styles.aiMeta}>AI · {message.time}</Text>
            <Text style={styles.memberText}>{message.text}</Text>
            <Pressable accessibilityRole="button" onPress={onAiActionPress} style={styles.aiAction}>
              <Text style={styles.aiActionText}>{message.actionLabel}</Text>
            </Pressable>
          </View>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  tools: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 1,
    flexDirection: 'row',
  },
  toolButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    gap: 10,
    paddingRight: 50,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...theme.typography.tiny10,
    color: theme.color.text.primary,
  },
  memberBody: {
    flexShrink: 1,
  },
  meta: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  memberText: {
    ...theme.typography.body15,
    color: theme.color.text.primary,
  },
  mineRow: {
    alignItems: 'flex-end',
    gap: 4,
  },
  sendStatus: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  sendFailed: {
    color: theme.color.status.error,
  },
  mineBubble: {
    maxWidth: '78%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: theme.color.text.primary,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 4,
    borderBottomLeftRadius: 14,
  },
  mineText: {
    ...theme.typography.body15,
    color: theme.color.text.onDark,
  },
  statusRow: {
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primaryTint,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.color.brand.primary,
  },
  statusText: {
    ...theme.typography.small12,
    color: theme.color.brand.primary,
  },
  notice: {
    ...theme.typography.small12,
    textAlign: 'center',
    color: theme.color.text.placeholder,
  },
  aiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  aiAvatar: {
    backgroundColor: theme.color.brand.primary,
  },
  aiAvatarText: {
    color: theme.color.text.onDark,
  },
  aiCard: {
    flex: 1,
    minWidth: 0,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.brand.primarySoft,
  },
  aiMeta: {
    ...theme.typography.small12Medium,
    color: theme.color.brand.primary,
  },
  aiAction: {
    marginTop: theme.space.md,
    height: 40,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiActionText: {
    ...theme.typography.caption13,
    color: theme.color.text.onDark,
  },
});

export default MessageItem;
