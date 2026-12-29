import type { VoteDetailResponse } from '@sumo-ai/shared';
import { StyleSheet, Text, View } from 'react-native';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { getVoteResults } from '@/components/vote/voteResults';
import { theme } from '@/styles/theme';

interface VoteClosedCardProps {
  vote: Pick<
    VoteDetailResponse,
    'topic' | 'isMultipleChoice' | 'options' | 'votedCount' | 'memberCount'
  >;
  // 결과 자세히 보기 → 투표 상세 (/vote/[voteId])
  onDetailPress: () => void;
}

// 시안 토큰 밖 값: 파란 1위 줄 안의 반투명 막대 바탕
const WINNER_TRACK_COLOR = 'rgba(255, 255, 255, 0.3)';

// 채팅방의 투표 카드가 마감된 뒤의 모습. 1위 하나 · 동점 · 0표 · 다중 선택을 모두 이 카드로 그린다.
// 아래 회색 알림 줄은 채팅방이 getVoteClosedNotice 로 그린다.
function VoteClosedCard({ vote, onDetailPress }: VoteClosedCardProps) {
  const unit = vote.isMultipleChoice ? '명' : '표';

  return (
    <View style={styles.card}>
      <Text style={styles.kind}>
        {vote.isMultipleChoice ? '투표 · 여러 개 선택 · 종료' : '투표 · 종료'}
      </Text>
      <Text style={styles.topic}>{vote.topic}</Text>

      <View style={styles.options}>
        {getVoteResults(vote).map(({ option, percent, isWinner }) => (
          <View key={option.id} style={[styles.option, isWinner && styles.optionWinner]}>
            <View style={styles.optionTop}>
              {isWinner ? <Badge label="1위" tone="inverse" size="sm" /> : null}
              <Text style={[styles.optionTitle, isWinner && styles.textOnDark]}>
                {option.title}
              </Text>
              <Text style={[styles.count, isWinner && styles.textOnDark]}>
                {vote.isMultipleChoice
                  ? `${option.voteCount}${unit} · ${percent}%`
                  : `${option.voteCount}${unit}`}
              </Text>
            </View>
            <View style={[styles.track, isWinner && styles.trackWinner]}>
              <View
                style={[styles.fill, { width: `${percent}%` }, isWinner && styles.fillWinner]}
              />
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.summary}>
        투표 종료 · {vote.votedCount} / {vote.memberCount} 참여
      </Text>
      <Button label="결과 자세히 보기" variant="outline" onPress={onDetailPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: theme.space.lg,
    gap: theme.space.sm,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.surface,
  },
  kind: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  topic: {
    ...theme.typography.body16SemiBold,
    color: theme.color.text.primary,
  },
  options: {
    gap: 6,
  },
  option: {
    paddingVertical: 10,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.subtle,
  },
  optionWinner: {
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primary,
  },
  optionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionTitle: {
    ...theme.typography.body14Medium,
    flex: 1,
    color: theme.color.text.tertiary,
  },
  count: {
    ...theme.typography.caption13Medium,
    color: theme.color.text.tertiary,
  },
  textOnDark: {
    color: theme.color.text.onDark,
  },
  track: {
    marginTop: 6,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.color.chart.track,
    overflow: 'hidden',
  },
  trackWinner: {
    backgroundColor: WINNER_TRACK_COLOR,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: theme.color.icon.muted,
  },
  fillWinner: {
    backgroundColor: theme.color.bg.surface,
  },
  summary: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
});

export default VoteClosedCard;
