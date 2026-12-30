import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import type { TermsArticle, TermsCard } from '@/constants/terms';
import { theme } from '@/styles/theme';

interface TermsScreenProps {
  title: string;
  // 맨 위 회색 줄. 예) 시행일 2026년 12월 1일 · [필수]
  caption: string;
  intro?: string;
  cards?: readonly TermsCard[];
  articles: readonly TermsArticle[];
  onBackPress: () => void;
  // 넘기면 아래에 「확인」 버튼이 생긴다 (약관 동의에서 열었을 때). 동의 체크를 대신 켜 주지는 않는다.
  onConfirmPress?: () => void;
}

function TermsScreen({
  title,
  caption,
  intro,
  cards = [],
  articles,
  onBackPress,
  onConfirmPress,
}: TermsScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title={title} onBackPress={onBackPress} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.bodyContent,
          { paddingBottom: theme.space.xxl + (onConfirmPress ? 0 : insets.bottom) },
        ]}
      >
        <Text style={styles.caption}>{caption}</Text>
        {intro ? <Text style={[styles.articleBody, styles.intro]}>{intro}</Text> : null}
        {cards.map((card) => (
          <View key={card.title} style={styles.card}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {card.title}
            </Text>
            {card.rows.map((row) => (
              <View key={row.label}>
                <Text style={styles.cardLabel}>{row.label}</Text>
                <Text style={styles.cardValue}>{row.value}</Text>
              </View>
            ))}
          </View>
        ))}
        {articles.map((article) => (
          <View key={article.title} style={styles.article}>
            <Text style={styles.articleTitle} accessibilityRole="header">
              {article.title}
            </Text>
            {article.paragraphs.map((paragraph) => (
              <Text key={paragraph} style={styles.articleBody}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>

      {onConfirmPress ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.xl) }]}>
          <Button label="확인" variant="dark" onPress={onConfirmPress} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  bodyContent: {
    paddingTop: 20,
    paddingHorizontal: theme.space.xl,
  },
  caption: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
  intro: {
    marginTop: theme.space.md,
  },
  card: {
    marginTop: 14,
    paddingVertical: 14,
    paddingHorizontal: theme.space.lg,
    gap: 10,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    borderRadius: theme.radius.md,
  },
  cardTitle: {
    ...theme.typography.body14SemiBold,
    color: theme.color.text.primary,
  },
  cardLabel: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  cardValue: {
    ...theme.typography.body14,
    color: theme.color.text.primary,
  },
  article: {
    marginTop: 22,
    gap: 6,
  },
  articleTitle: {
    ...theme.typography.body15SemiBold,
    color: theme.color.text.primary,
  },
  articleBody: {
    ...theme.typography.body14,
    // 긴 글이라 시안에서 약관 본문만 행간을 1.7 로 넓게 둔다.
    lineHeight: 24,
    color: theme.color.text.secondary,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
});

export default TermsScreen;
