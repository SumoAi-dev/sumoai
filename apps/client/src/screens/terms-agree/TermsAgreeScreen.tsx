import type { ConsentType } from '@sumo-ai/shared';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import CheckCircle from '@/components/ui/CheckCircle';
import ChevronLeftIcon from '@/components/ui/icons/ChevronLeftIcon';
import AgreementRow from '@/screens/terms-agree/components/AgreementRow';
import { theme } from '@/styles/theme';

// 시안의 아래 여백. 홈 막대가 있는 폰은 그 높이가 더 크면 그만큼 띄운다.
const FOOTER_BOTTOM_SPACE = 40;

const AGREEMENTS = [
  { type: 'age', label: '만 18세 이상입니다', hasDocument: false },
  { type: 'terms', label: '이용약관 동의', hasDocument: true },
  { type: 'privacy', label: '개인정보 수집 · 이용 동의', hasDocument: true },
  { type: 'ai_processing', label: 'AI 대화 분석 동의', hasDocument: true },
] as const satisfies readonly { type: ConsentType; label: string; hasDocument: boolean }[];

export type TermsDocumentType = Extract<(typeof AGREEMENTS)[number], { hasDocument: true }>['type'];

interface TermsAgreeScreenProps {
  onBackPress: () => void;
  onTermsViewPress: (type: TermsDocumentType) => void;
  onAgreePress: () => void;
  // 동의를 저장하는 중이면 버튼을 끄고 문구를 바꾼다 (두 번 누르기 막기)
  isSubmitting?: boolean;
}

function TermsAgreeScreen({
  onBackPress,
  onTermsViewPress,
  onAgreePress,
  isSubmitting = false,
}: TermsAgreeScreenProps) {
  const insets = useSafeAreaInsets();
  // 약관 보기 화면에 다녀와도 이 화면은 그대로 남아 있어서 체크 상태가 유지된다.
  const [agreedTypes, setAgreedTypes] = useState<ReadonlySet<ConsentType>>(new Set());
  const hasAgreedAll = AGREEMENTS.every(({ type }) => agreedTypes.has(type));

  // 전체 동의: 하나라도 꺼져 있으면 모두 켜고, 다 켜져 있으면 모두 끈다.
  const handleAllPress = () => {
    setAgreedTypes(new Set(hasAgreedAll ? [] : AGREEMENTS.map(({ type }) => type)));
  };

  const handleToggle = (type: ConsentType) => {
    setAgreedTypes((current) => {
      const next = new Set(current);
      if (!next.delete(type)) {
        next.add(type);
      }
      return next;
    });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          onPress={onBackPress}
          style={styles.backButton}
        >
          <ChevronLeftIcon />
        </Pressable>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <Text style={styles.title} accessibilityRole="header">
          {'SUMO_AI를 시작하려면\n약관에 동의해 주세요'}
        </Text>
        <Text style={styles.subtitle}>처음 한 번만 동의하면 돼요.</Text>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: hasAgreedAll }}
          accessibilityLabel="전체 동의"
          onPress={handleAllPress}
          style={[styles.allBox, hasAgreedAll && styles.allBoxOn]}
        >
          <CheckCircle isChecked={hasAgreedAll} />
          <Text style={styles.allLabel}>전체 동의</Text>
        </Pressable>

        <View style={styles.rows}>
          {AGREEMENTS.map((agreement) => (
            <AgreementRow
              key={agreement.type}
              label={agreement.label}
              isChecked={agreedTypes.has(agreement.type)}
              onToggle={() => handleToggle(agreement.type)}
              onViewPress={
                agreement.hasDocument ? () => onTermsViewPress(agreement.type) : undefined
              }
            />
          ))}
        </View>
      </ScrollView>

      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, FOOTER_BOTTOM_SPACE) }]}
      >
        <Button
          label={isSubmitting ? '저장하는 중…' : '동의하고 시작하기'}
          variant="dark"
          onPress={onAgreePress}
          isDisabled={!hasAgreedAll || isSubmitting}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  topBar: {
    paddingTop: 6,
    paddingHorizontal: theme.space.md,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingTop: 20,
    paddingHorizontal: theme.space.xl,
  },
  title: {
    ...theme.typography.title24,
    lineHeight: 34,
    color: theme.color.text.primary,
  },
  subtitle: {
    ...theme.typography.body14,
    lineHeight: 22,
    marginTop: 10,
    color: theme.color.text.tertiary,
  },
  allBox: {
    marginTop: theme.space.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    padding: theme.space.lg,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    borderRadius: 14,
    backgroundColor: theme.color.bg.surface,
  },
  allBoxOn: {
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  allLabel: {
    ...theme.typography.body16SemiBold,
    color: theme.color.text.primary,
  },
  rows: {
    marginTop: theme.space.sm,
    paddingHorizontal: theme.space.lg,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default TermsAgreeScreen;
