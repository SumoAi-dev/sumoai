import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { theme } from '@/styles/theme';

interface AdminLoginScreenProps {
  onBackPress: () => void;
  onSubmit: (email: string, password: string) => void;
  isSubmitting: boolean;
  errorMessage: string | null;
}

// 관리자만 쓰는 이메일 · 비밀번호 로그인. 시안에 없는 화면이다.
function AdminLoginScreen({
  onBackPress,
  onSubmit,
  isSubmitting,
  errorMessage,
}: AdminLoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const canSubmit = email.trim() !== '' && password !== '' && !isSubmitting;

  const handleSubmit = () => {
    if (canSubmit) {
      onSubmit(email.trim(), password);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader title="관리자 로그인" onBackPress={onBackPress} />
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <TextInput
            accessibilityLabel="이메일"
            placeholder="이메일"
            placeholderTextColor={theme.color.text.placeholder}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            style={styles.input}
          />
          <TextInput
            accessibilityLabel="비밀번호"
            placeholder="비밀번호"
            placeholderTextColor={theme.color.text.placeholder}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            secureTextEntry
            onSubmitEditing={handleSubmit}
            style={styles.input}
          />
          {errorMessage && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {errorMessage}
            </Text>
          )}
          <Button
            label={isSubmitting ? '로그인하는 중…' : '로그인'}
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
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  body: { padding: theme.space.xl, gap: theme.space.md },
  input: {
    ...theme.typography.body15,
    height: 52,
    paddingHorizontal: theme.space.lg,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    color: theme.color.text.primary,
  },
  error: { ...theme.typography.caption13, color: theme.color.status.error },
});

export default AdminLoginScreen;
