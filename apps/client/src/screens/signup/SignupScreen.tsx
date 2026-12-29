import {
  getNicknameProblem,
  isValidEmail,
  NICKNAME_PROBLEM_MESSAGES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type SignupRequest,
} from '@sumo-ai/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import AuthTextField from '@/screens/login/components/AuthTextField';
import { theme } from '@/styles/theme';

interface SignupScreenProps {
  onBackPress: () => void;
  onSubmit: (request: SignupRequest) => void;
  isSubmitting: boolean;
  // 서버가 이미 가입된 이메일이라고 답했을 때
  emailServerError: string | null;
  onEmailChange: () => void;
}

// 이메일 회원가입. 약관 동의는 가입한 뒤 구글 로그인과 같은 화면에서 받는다.
function SignupScreen({
  onBackPress,
  onSubmit,
  isSubmitting,
  emailServerError,
  onEmailChange,
}: SignupScreenProps) {
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');

  const nicknameProblem = getNicknameProblem(nickname);
  const isEmailValid = isValidEmail(email);
  const isPasswordValid =
    password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
  const canSubmit =
    isEmailValid &&
    nicknameProblem === null &&
    isPasswordValid &&
    password === passwordAgain &&
    !isSubmitting;

  const handleEmailChange = (text: string) => {
    setEmail(text);
    onEmailChange();
  };
  const handleSubmit = () => {
    if (canSubmit) {
      onSubmit({ email: email.trim(), nickname: nickname.trim(), password });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
        <ScreenHeader title="회원가입" onBackPress={onBackPress} />
        {/* 아직 쓰지 않은 칸에는 오류를 띄우지 않는다. */}
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <AuthTextField
            label="이메일"
            value={email}
            onChangeText={handleEmailChange}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoComplete="email"
            errorMessage={
              email !== '' && !isEmailValid ? '이메일 형식으로 입력해 주세요' : emailServerError
            }
          />
          <AuthTextField
            label="닉네임"
            value={nickname}
            onChangeText={setNickname}
            placeholder="채팅방에서 보이는 이름"
            autoComplete="nickname"
            errorMessage={
              nickname !== '' && nicknameProblem ? NICKNAME_PROBLEM_MESSAGES[nicknameProblem] : null
            }
          />
          <AuthTextField
            label="비밀번호"
            value={password}
            onChangeText={setPassword}
            placeholder={`${PASSWORD_MIN_LENGTH}자 이상`}
            autoComplete="new-password"
            secureTextEntry
            errorMessage={
              password !== '' && !isPasswordValid
                ? `비밀번호는 ${PASSWORD_MIN_LENGTH}~${PASSWORD_MAX_LENGTH}자로 입력해 주세요`
                : null
            }
          />
          <AuthTextField
            label="비밀번호 확인"
            value={passwordAgain}
            onChangeText={setPasswordAgain}
            placeholder="한 번 더 입력"
            autoComplete="new-password"
            secureTextEntry
            onSubmitEditing={handleSubmit}
            errorMessage={
              passwordAgain !== '' && password !== passwordAgain ? '비밀번호가 서로 달라요' : null
            }
          />
          <Button
            label={isSubmitting ? '가입하는 중…' : '가입하기'}
            variant="dark"
            onPress={handleSubmit}
            isDisabled={!canSubmit}
          />
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  body: {
    padding: theme.space.lg,
    gap: 20,
  },
});

export default SignupScreen;
