import { StyleSheet, Text, View } from 'react-native';
import Badge from '@/components/ui/Badge';
import { theme } from '@/styles/theme';

interface VoteOptionResultCardProps {
  title: string;
  description: string;
  voteCount: number;
  // 0 ~ 100
  percent: number;
  // 여러 개 고르는 투표면 표 대신 고른 사람 수로 보여 준다
  isMultiple: boolean;
  isMine: boolean;
  // 종료 화면에서 가장 많이 받은 선택지
  isWinner: boolean;
  isClosed: boolean;
}

// 시안 토큰 밖 값: 종료 화면 파란 1위 카드 안의 반투명 흰색
const WINNER_DESCRIPTION_COLOR = 'rgba(255, 255, 255, 0.85)';
const WINNER_TRACK_COLOR = 'rgba(255, 255, 255, 0.3)';

// 카드 모습은 네 가지다.
// - 진행 중 · 내 선택: 파란 테두리 + 연한 파란 바탕, 파란 막대
// - 진행 중 · 다른 선택지: 회색 테두리, 회색 막대
// - 종료 · 1위: 파란 바탕 + 흰 글자, 흰 막대
// - 종료 · 나머지: 연한 회색 바탕, 흐린 글자와 막대
function VoteOptionResultCard({
  title,
  description,
  voteCount,
  percent,
  isMultiple,
  isMine,
  isWinner,
  isClosed,
}: VoteOptionResultCardProps) {
  const isWinnerCard = isClosed && isWinner;
  const isMutedCard = isClosed && !isWinner;
  const isHighlightedCard = !isClosed && isMine;
  const count = `${voteCount}${isMultiple ? '명' : '표'}`;
  const countLabel = isMultiple || isClosed ? `${count} · ${percent}%` : count;

  return (
    <View
      style={[
        styles.card,
        isWinnerCard && styles.cardWinner,
        isMutedCard && styles.cardMuted,
        isHighlightedCard && styles.cardHighlighted,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleRow}>
          {isWinnerCard ? <Badge label="1위" tone="inverse" size="sm" /> : null}
          <Text
            style={[
              styles.title,
              isWinnerCard && styles.textOnDark,
              isMutedCard && styles.textMuted,
            ]}
          >
            {title}
          </Text>
          {isMine ? (
            <Badge label="내 선택" tone={isWinnerCard ? 'translucent' : 'primary'} size="sm" />
          ) : null}
        </View>
        <Text
          style={[styles.count, isWinnerCard && styles.textOnDark, isMutedCard && styles.textMuted]}
        >
          {countLabel}
        </Text>
      </View>
      <Text style={[styles.description, isWinnerCard && styles.descriptionOnDark]}>
        {description}
      </Text>
      <View style={[styles.track, isWinnerCard && styles.trackOnDark]}>
        <View
          style={[
            styles.fill,
            { width: `${percent}%` },
            isWinnerCard && styles.fillOnDark,
            isMutedCard && styles.fillMuted,
            !isClosed && !isMine && styles.fillOther,
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: theme.space.md,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    backgroundColor: theme.color.bg.surface,
  },
  cardHighlighted: {
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primarySoft,
  },
  cardWinner: {
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primary,
  },
  cardMuted: {
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.subtle,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
  },
  title: {
    ...theme.typography.body16Medium,
    color: theme.color.text.primary,
  },
  count: {
    ...theme.typography.body14SemiBold,
    color: theme.color.text.primary,
  },
  textOnDark: {
    color: theme.color.text.onDark,
  },
  textMuted: {
    color: theme.color.text.tertiary,
  },
  description: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
    marginTop: 2,
  },
  descriptionOnDark: {
    color: WINNER_DESCRIPTION_COLOR,
  },
  track: {
    marginTop: theme.space.sm,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.color.chart.track,
    overflow: 'hidden',
  },
  trackOnDark: {
    backgroundColor: WINNER_TRACK_COLOR,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: theme.color.brand.primary,
  },
  fillOnDark: {
    backgroundColor: theme.color.bg.surface,
  },
  fillMuted: {
    backgroundColor: theme.color.icon.muted,
  },
  fillOther: {
    backgroundColor: theme.color.text.placeholder,
  },
});

export default VoteOptionResultCard;
