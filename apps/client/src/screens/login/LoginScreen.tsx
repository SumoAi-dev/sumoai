import type { DevUser } from '@sumo-ai/shared';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import DevLoginPanel from '@/screens/login/components/DevLoginPanel';
import GoogleSignInButton from '@/screens/login/components/GoogleSignInButton';
import { FONT_FAMILY, theme } from '@/styles/theme';

const FEATURES = [
  { number: '01', label: '기록' },
  { number: '02', label: '정리' },
  { number: '03', label: '추가 의견' },
] as const;

interface LoginScreenProps {
  onGoogleSignInPress: () => void;
  // 웹에서 구글 로그인을 마치면 받는 ID 토큰
  onGoogleIdToken: (idToken: string) => void;
  // 웹에서 구글 버튼을 누른 순간 (로그인을 마치기 전)
  onGoogleSignInStart?: () => void;
  onAdminLoginPress: () => void;
  withdrawNotice?: string | null;
  // 개발용 로그인 사용자 목록. 비어 있으면 (운영 · 서버에서 꺼 둠) 버튼 묶음을 그리지 않는다.
  devUsers?: readonly DevUser[];
  onDevUserPress?: (user: DevUser) => void;
}

function LoginScreen({
  onGoogleSignInPress,
  onGoogleIdToken,
  onGoogleSignInStart,
  onAdminLoginPress,
  withdrawNotice = null,
  devUsers = [],
  onDevUserPress,
}: LoginScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {/* 작은 휴대폰에서 넘치면 스크롤하고, 넉넉하면 버튼을 맨 아래로 민다. */}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, LOGIN_BOTTOM_SPACE) },
        ]}
      >
        <View style={styles.logoRow}>
          <View style={styles.logoMark} />
          <Text style={styles.logoText}>SUMO_AI</Text>
        </View>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>SMART WORKSPACE</Text>
          <Text style={styles.headline} accessibilityRole="header">
            {'대화는 그대로,\n일정은 깔끔하게.'}
          </Text>
          <Text style={styles.description}>
            AI 사회자가 대화를 기록하고 정리한 뒤, 더 나은 의견과 반대 의견을 붙여 일정을 제안해요.
          </Text>
        </View>

        <View style={styles.features}>
          {FEATURES.map((feature) => (
            <View key={feature.number}>
              <Text style={styles.featureNumber}>{feature.number}</Text>
              <Text style={styles.featureLabel}>{feature.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          {withdrawNotice ? (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <Text style={styles.noticeText}>{withdrawNotice}</Text>
            </View>
          ) : null}
          <GoogleSignInButton
            onPress={onGoogleSignInPress}
            onIdToken={onGoogleIdToken}
            onSignInStart={onGoogleSignInStart}
          />
          <Pressable accessibilityRole="link" onPress={onAdminLoginPress} hitSlop={8}>
            <Text style={styles.adminLink}>관리자 로그인</Text>
          </Pressable>
          {devUsers.length > 0 && onDevUserPress ? (
            <DevLoginPanel users={devUsers} onUserPress={onDevUserPress} />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// 시안의 아래 여백. 홈 막대가 있는 폰은 그 높이가 더 크면 그만큼 띄운다.
const LOGIN_BOTTOM_SPACE = 48;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  content: {
    flexGrow: 1,
    paddingTop: theme.space.xxl,
    paddingHorizontal: theme.space.xl,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoMark: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: theme.color.text.primary,
  },
  logoText: {
    ...theme.typography.title17,
    color: theme.color.text.primary,
  },
  intro: {
    marginTop: 72,
    gap: 14,
  },
  eyebrow: {
    ...theme.typography.small12,
    letterSpacing: 1,
    color: theme.color.text.tertiary,
  },
  headline: {
    ...theme.typography.display32,
    lineHeight: 42,
    letterSpacing: -0.6,
    color: theme.color.text.primary,
  },
  description: {
    ...theme.typography.body15,
    lineHeight: 25,
    color: theme.color.text.secondary,
  },
  features: {
    marginTop: 28,
    paddingTop: 20,
    flexDirection: 'row',
    gap: 28,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.subtle,
  },
  featureNumber: {
    ...theme.typography.caption13,
    fontFamily: FONT_FAMILY.semiBold,
    color: theme.color.text.primary,
  },
  featureLabel: {
    ...theme.typography.caption13,
    color: theme.color.text.secondary,
  },
  footer: {
    // 남는 공간을 모두 위에 두어 버튼을 맨 아래로 민다.
    marginTop: 'auto',
    paddingTop: theme.space.xxl,
    gap: theme.space.md,
  },
  adminLink: {
    ...theme.typography.caption13,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  notice: {
    paddingVertical: 10,
    paddingHorizontal: theme.space.lg,
    alignSelf: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.primary,
  },
  noticeText: {
    ...theme.typography.caption13,
    color: theme.color.text.onDark,
  },
});

export default LoginScreen;
