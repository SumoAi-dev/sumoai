import { EMAIL_INVALID_MESSAGE, isValidEmail, type DevUser } from '@sumo-ai/shared';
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
import FormTextField from '@/components/ui/FormTextField';
import PasswordInput from '@/components/ui/PasswordInput';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import DevLoginPanel from '@/screens/login/components/DevLoginPanel';
import GoogleSignInButton from '@/screens/login/components/GoogleSignInButton';
import { theme } from '@/styles/theme';

interface LoginScreenProps {
  // 이메일이나 비밀번호가 틀렸으면 'wrong' 을 돌려준다 (칸 아래에 알린다). 나머지 실패는 부른 쪽이 토스트로 알린다.
  onEmailSignIn: (email: string, password: string) => Promise<'done' | 'wrong'>;
  // 로그인 응답을 기다리는 중. 입력칸 · 로그인 버튼 · 회원가입 링크를 잠근다.
  isSigningIn?: boolean;
  onSignupPress: () => void;
  onGoogleSignInPress: () => void;
  // 웹에서 구글 로그인을 마치면 받는 ID 토큰
  onGoogleIdToken: (idToken: string) => void;
  // 웹에서 구글 버튼을 누른 순간 (로그인을 마치기 전)
  onGoogleSignInStart?: () => void;
  withdrawNotice?: string | null;
  // 개발용 로그인 사용자 목록. 비어 있으면 (운영 · 서버에서 꺼 둠) 버튼 묶음을 그리지 않는다.
  devUsers?: readonly DevUser[];
  onDevUserPress?: (user: DevUser) => void;
}

function LoginScreen({
  onEmailSignIn,
  isSigningIn = false,
  onSignupPress,
  onGoogleSignInPress,
  onGoogleIdToken,
  onGoogleSignInStart,
  withdrawNotice = null,
  devUsers = [],
  onDevUserPress,
}: LoginScreenProps) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const canSubmit = email.trim() !== '' && password !== '' && !isSigningIn;

  const handleEmailChange = (text: string) => {
    setEmail(text);
    setEmailError(null);
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    setPasswordError(null);
  };

  const handleEmailSignInPress = async () => {
    if (!canSubmit) {
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError(EMAIL_INVALID_MESSAGE);
      return;
    }
    if ((await onEmailSignIn(email, password)) === 'wrong') {
      setPassword('');
      setPasswordError(ERROR_MESSAGES.loginWrong);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        {/* 작은 휴대폰에서 넘치면 스크롤하고, 넉넉하면 구글 버튼을 맨 아래로 민다. */}
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, LOGIN_BOTTOM_SPACE) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoRow}>
            <View style={styles.logoMark} />
            <Text style={styles.logoText}>SUMO_AI</Text>
          </View>

          <Text style={styles.headline} accessibilityRole="header">
            {'대화는 그대로,\n일정은 깔끔하게.'}
          </Text>

          <View style={styles.form}>
            <FormTextField
              label="이메일"
              value={email}
              onChangeText={handleEmailChange}
              error={emailError}
              placeholder="name@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              editable={!isSigningIn}
            />
            <PasswordInput
              label="비밀번호"
              value={password}
              onChangeText={handlePasswordChange}
              error={passwordError}
              placeholder="비밀번호 입력"
              autoComplete="current-password"
              editable={!isSigningIn}
              returnKeyType="done"
              onSubmitEditing={() => void handleEmailSignInPress()}
            />
            <Button
              label={isSigningIn ? '로그인하는 중…' : '로그인'}
              variant="dark"
              onPress={() => void handleEmailSignInPress()}
              isDisabled={!canSubmit}
            />
            {/* TODO: 비밀번호 찾기 화면을 만들면 옆에 「비밀번호 찾기」 링크를 붙인다 */}
            <Pressable
              accessibilityRole="link"
              accessibilityState={{ disabled: isSigningIn }}
              disabled={isSigningIn}
              onPress={onSignupPress}
              hitSlop={LINK_HIT_SLOP}
              style={styles.link}
            >
              <Text style={[styles.linkText, isSigningIn && styles.linkTextDisabled]}>
                회원가입
              </Text>
            </Pressable>
          </View>

          <View style={styles.footer}>
            {withdrawNotice ? (
              <View style={styles.notice} accessibilityLiveRegion="polite">
                <Text style={styles.noticeText}>{withdrawNotice}</Text>
              </View>
            ) : null}
            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>또는</Text>
              <View style={styles.dividerLine} />
            </View>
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

// 글자가 작아서 눌리는 범위만 넓힌다.
const LINK_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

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
  headline: {
    ...theme.typography.display28,
    marginTop: 40,
    color: theme.color.text.primary,
  },
  form: {
    marginTop: theme.space.xxl,
    gap: theme.space.lg,
  },
  link: {
    alignSelf: 'center',
  },
  linkText: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
  },
  linkTextDisabled: {
    color: theme.color.text.placeholder,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.color.border.subtle,
  },
  dividerText: {
    ...theme.typography.caption13,
    color: theme.color.text.placeholder,
  },
  footer: {
    // 남는 공간을 모두 위에 두어 버튼을 맨 아래로 민다.
    marginTop: 'auto',
    paddingTop: theme.space.xxl,
    gap: theme.space.md,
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
