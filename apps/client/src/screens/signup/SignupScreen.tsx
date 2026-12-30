import {
  EMAIL_INVALID_MESSAGE,
  getNicknameProblem,
  isValidEmail,
  isValidPassword,
  NICKNAME_PROBLEM_MESSAGES,
  PASSWORD_RULE_MESSAGE,
} from '@sumo-ai/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import FormTextField from '@/components/ui/FormTextField';
import PasswordInput from '@/components/ui/PasswordInput';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { theme } from '@/styles/theme';

export interface SignupForm {
  name: string;
  email: string;
  password: string;
}

interface SignupScreenProps {
  onBackPress: () => void;
  onNextPress: (form: SignupForm) => void;
  // 인증번호를 보내는 중. 보낸 값과 화면의 값이 달라지지 않게 입력칸도 잠근다.
  isSubmitting?: boolean;
  // 서버가 이메일을 거절한 이유 (이미 가입된 이메일)
  emailServerError?: string | null;
  onEmailChange?: () => void;
}

// 이메일 회원가입. 아직 계정을 만들지 않고, 인증번호와 약관 동의를 마친 뒤에 만든다.
function SignupScreen({
  onBackPress,
  onNextPress,
  isSubmitting = false,
  emailServerError = null,
  onEmailChange,
}: SignupScreenProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordCheck, setPasswordCheck] = useState('');

  const nameProblem = getNicknameProblem(name);
  const isEmailOk = isValidEmail(email);
  const isPasswordOk = isValidPassword(password);
  const isPasswordCheckOk = password === passwordCheck;
  const canSubmit =
    nameProblem === null &&
    isEmailOk &&
    isPasswordOk &&
    isPasswordCheckOk &&
    emailServerError === null &&
    !isSubmitting;

  // 이메일은 다 쓰기 전까지 항상 틀린 모양이라, 칸을 떠난 뒤에만 알린다.
  const [hasLeftEmail, setHasLeftEmail] = useState(false);
  const emailFormatError =
    hasLeftEmail && email !== '' && !isEmailOk ? EMAIL_INVALID_MESSAGE : null;

  const handleEmailChange = (text: string) => {
    setEmail(text);
    onEmailChange?.();
  };

  const handleNextPress = () => {
    if (canSubmit) {
      onNextPress({ name: name.trim(), email, password });
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader title="회원가입" onBackPress={onBackPress} />

        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          <FormTextField
            label="이름"
            value={name}
            onChangeText={setName}
            placeholder="채팅방에서 보일 이름"
            error={name !== '' && nameProblem ? NICKNAME_PROBLEM_MESSAGES[nameProblem] : null}
            autoComplete="nickname"
            editable={!isSubmitting}
          />
          <FormTextField
            label="이메일"
            value={email}
            onChangeText={handleEmailChange}
            onBlur={() => setHasLeftEmail(true)}
            placeholder="name@example.com"
            error={emailServerError ?? emailFormatError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!isSubmitting}
          />
          <PasswordInput
            label="비밀번호"
            value={password}
            onChangeText={setPassword}
            placeholder="비밀번호 입력"
            hint={PASSWORD_RULE_MESSAGE}
            error={password !== '' && !isPasswordOk ? PASSWORD_RULE_MESSAGE : null}
            autoComplete="new-password"
            editable={!isSubmitting}
          />
          <PasswordInput
            label="비밀번호 확인"
            value={passwordCheck}
            onChangeText={setPasswordCheck}
            placeholder="비밀번호 다시 입력"
            error={
              passwordCheck !== '' && !isPasswordCheckOk ? ERROR_MESSAGES.passwordMismatch : null
            }
            autoComplete="new-password"
            editable={!isSubmitting}
            returnKeyType="done"
            onSubmitEditing={handleNextPress}
          />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.xl) }]}>
          <Button
            label={isSubmitting ? '인증번호를 보내는 중…' : '다음'}
            variant="dark"
            onPress={handleNextPress}
            isDisabled={!canSubmit}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  bodyContent: {
    padding: theme.space.xl,
    gap: 18,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default SignupScreen;
