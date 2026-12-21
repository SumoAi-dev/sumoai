import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { theme } from '@/styles/theme';
import type { Terms } from '@/screens/terms/termsMock';

interface TermsScreenProps {
  terms: Terms;
  onBackPress: () => void;
}

function TermsScreen({ terms, onBackPress }: TermsScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title="이용약관" onBackPress={onBackPress} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.bodyContent,
          { paddingBottom: theme.space.xxl + insets.bottom },
        ]}
      >
        <Text style={styles.effectiveDate}>{terms.effectiveDate}</Text>
        {terms.articles.map((article) => (
          <View key={article.title} style={styles.article}>
            <Text style={styles.articleTitle} accessibilityRole="header">
              {article.title}
            </Text>
            <Text style={styles.articleBody}>{article.body}</Text>
          </View>
        ))}
      </ScrollView>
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
  effectiveDate: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
  article: {
    marginTop: 22,
    gap: theme.space.sm,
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
});

export default TermsScreen;
