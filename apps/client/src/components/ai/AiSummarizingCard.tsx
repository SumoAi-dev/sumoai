import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import Avatar from '@/components/ai/Avatar';
import { theme } from '@/styles/theme';

// 채팅방에 뜨는 'AI 정리 중' 카드 (시안: AI 정리 중)
type AiSummarizingCardProps = {
  messageCount: number;
  foundCount: number;
};

const SKELETON_WIDTHS: `${number}%`[] = ['92%', '76%', '54%'];

function AiSummarizingCard({ messageCount, foundCount }: AiSummarizingCardProps) {
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Avatar label="AI" tone="ai" />
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Spinner />
          <Text style={styles.title}>방금 대화를 정리하고 있어요</Text>
        </View>
        <Text style={styles.meta}>
          메시지 {messageCount}개 읽음 · 일정 관련 {foundCount}개 찾음
        </Text>
        <View style={styles.skeleton}>
          {SKELETON_WIDTHS.map((width) => (
            <View key={width} style={[styles.skeletonLine, { width }]} />
          ))}
        </View>
      </View>
    </View>
  );
}

function Spinner() {
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 900,
        easing: (t) => Easing.linear(t),
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [turn]);

  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return <Animated.View style={[styles.spinner, { transform: [{ rotate }] }]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primarySoft,
    borderRadius: theme.radius.md,
    padding: 14,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  title: { ...theme.typography.body14Medium, color: theme.color.text.primary },
  spinner: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: theme.color.brand.primaryBorder,
    borderTopColor: theme.color.brand.primary,
  },
  meta: { ...theme.typography.small12, color: theme.color.text.tertiary, marginTop: 6 },
  skeleton: { marginTop: theme.space.md, gap: theme.space.sm },
  // 시안 전용 스켈레톤 색 (theme 에 없음)
  skeletonLine: { height: 10, borderRadius: 5, backgroundColor: '#ECEEF3' },
});

export default AiSummarizingCard;
