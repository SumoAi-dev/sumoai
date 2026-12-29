import type { DevUser } from '@sumo-ai/shared';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import AuthTextField from '@/screens/login/components/AuthTextField';
import DevLoginPanel from '@/screens/login/components/DevLoginPanel';
import GoogleSignInButton from '@/screens/login/components/GoogleSignInButton';
import { theme } from '@/styles/theme';

interface LoginScreenProps {
  onGoogleSignInPress: () => void;
  // 웹에서 구글 로그인을 마치면 받는 ID 토큰
  onGoogleIdToken: (idToken: string) => void;
  // 웹에서 구글 버튼을 누른 순간 (로그인을 마치기 전)
  onGoogleSignInStart?: () => void;
  onEmailLogin: (email: string, password: string) => void;
  onSignupPress: () => void;
  onFindPasswordPress: () => void;
  withdrawNotice?: string | null;
  // 개발용 로그인 사용자 목록. 비어 있으면 (운영 · 서버에서 꺼 둠) 버튼 묶음을 그리지 않는다.
  devUsers?: readonly DevUser[];
  onDevUserPress?: (user: DevUser) => void;
}

function LoginScreen({
  onGoogleSignInPress,
  onGoogleIdToken,
  onGoogleSignInStart,
  onEmailLogin,
  onSignupPress,
  onFindPasswordPress,
  withdrawNotice = null,
  devUsers = [],
  onDevUserPress,
}: LoginScreenProps) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const canLogin = email.trim() !== '' && password !== '';

  const handleLoginPress = () => {
    if (canLogin) {
      onEmailLogin(email.trim(), password);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, LOGIN_BOTTOM_SPACE) },
          ]}
        >
          <View style={styles.logoRow}>
            <View style={styles.logoMark} />
            <Text style={styles.logoText}>SUMO_AI</Text>
          </View>

          <Text style={styles.headline} accessibilityRole="header">
            {'대화는 그대로,\n일정은 깔끔하게.'}
          </Text>

          {withdrawNotice ? (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <Text style={styles.noticeText}>{withdrawNotice}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <AuthTextField
              label="이메일"
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoComplete="email"
            />
            <AuthTextField
              label="비밀번호"
              value={password}
              onChangeText={setPassword}
              placeholder="비밀번호"
              autoComplete="current-password"
              secureTextEntry
              onSubmitEditing={handleLoginPress}
            />
            <Button
              label="로그인"
              variant="dark"
              onPress={handleLoginPress}
              isDisabled={!canLogin}
            />
          </View>

          <View style={styles.links}>
            <Pressable accessibilityRole="link" onPress={onSignupPress} hitSlop={LINK_HIT_SLOP}>
              <Text style={styles.link}>회원가입</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onFindPasswordPress}
              hitSlop={LINK_HIT_SLOP}
            >
              <Text style={styles.link}>비밀번호 찾기</Text>
            </Pressable>
          </View>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>또는</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={styles.footer}>
            <GoogleSignInButton
              onPress={onGoogleSignInPress}
              onIdToken={onGoogleIdToken}
              onSignInStart={onGoogleSignInStart}
            />
            {devUsers.length > 0 && onDevUserPress ? (
              <DevLoginPanel users={devUsers} onUserPress={onDevUserPress} />
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

// 시안의 아래 여백. 홈 막대가 있는 폰은 그 높이가 더 크면 그만큼 띄운다.
const LOGIN_BOTTOM_SPACE = 48;
const LINK_HIT_SLOP = 10;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  content: {
    flexGrow: 1,
    paddingTop: 20,
    paddingHorizontal: theme.space.lg,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoMark: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: theme.color.text.primary,
  },
  logoText: {
    ...theme.typography.title17,
    color: theme.color.text.primary,
  },
  headline: {
    marginTop: 52,
    ...theme.typography.display32,
    lineHeight: 42,
    letterSpacing: -0.6,
    color: theme.color.text.primary,
  },
  form: {
    marginTop: 40,
    gap: 20,
  },
  links: {
    marginTop: theme.space.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
  },
  link: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
  },
  divider: {
    marginTop: 52,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.color.border.default,
  },
  dividerText: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
  footer: {
    gap: theme.space.lg,
  },
  notice: {
    marginTop: theme.space.xl,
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
