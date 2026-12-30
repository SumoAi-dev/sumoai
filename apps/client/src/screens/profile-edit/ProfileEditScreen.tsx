import {
  getNicknameProblem,
  NICKNAME_MAX_LENGTH,
  NICKNAME_PROBLEM_MESSAGES,
} from '@sumo-ai/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ErrorBanner from '@/components/ui/ErrorBanner';
import ScreenHeader from '@/components/ui/ScreenHeader';
import ProfilePhotoField from '@/screens/profile-edit/components/ProfilePhotoField';
import ProfileTextField from '@/screens/profile-edit/components/ProfileTextField';
import { theme } from '@/styles/theme';
import type { Profile } from '@/mocks/profileMock';

interface ProfileEditScreenProps {
  profile: Profile;
  onBackPress: () => void;
  onSave: (nickname: string) => void;
  // 저장 중이면 버튼을 끄고 문구를 바꾼다 (두 번 누르기 막기)
  isSaving?: boolean;
  // 저장 실패(인터넷 · 서버) 안내. 있으면 위쪽 배너 + 「다시 시도」 (시안: 오류 · 프로필 저장 실패)
  saveErrorMessage?: string | null;
  // 서버가 닉네임을 거절한 이유 (VALIDATION_FAILED · details.reason). 칸 아래 빨간 글씨로 보여 준다.
  nicknameServerError?: string | null;
  // 닉네임을 고치면 부른다. 서버가 거절한 이유를 지우는 데 쓴다.
  onNicknameChange?: () => void;
}

function ProfileEditScreen({
  profile,
  onBackPress,
  onSave,
  isSaving = false,
  saveErrorMessage = null,
  nicknameServerError = null,
  onNicknameChange,
}: ProfileEditScreenProps) {
  const insets = useSafeAreaInsets();
  // 입력 중인 닉네임. 저장하기를 눌러야 프로필에 반영되고, 뒤로 가면 버려진다. 저장이 실패해도 그대로 둔다.
  const [nickname, setNickname] = useState(profile.nickname);
  const trimmedNickname = nickname.trim();
  // 입력할 때마다 닉네임 규칙(2~10자, 한글 · 영문 · 숫자)을 검사한다. 서버와 같은 규칙이다.
  const nicknameProblem = getNicknameProblem(nickname);
  const nicknameError = nicknameProblem
    ? NICKNAME_PROBLEM_MESSAGES[nicknameProblem]
    : nicknameServerError;

  const handleNicknameChange = (text: string) => {
    setNickname(text);
    onNicknameChange?.();
  };

  const handleSavePress = () => {
    onSave(trimmedNickname);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader title="프로필 수정" onBackPress={onBackPress} />

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          {saveErrorMessage ? (
            <ErrorBanner message={saveErrorMessage} onRetry={handleSavePress} />
          ) : null}
          <ProfilePhotoField />
          <ProfileTextField
            label="닉네임"
            value={nickname}
            hint="채팅방에서 다른 멤버에게 보이는 이름이에요"
            onChangeText={handleNicknameChange}
            errorMessage={nicknameError}
            maxLength={NICKNAME_MAX_LENGTH}
          />
          <ProfileTextField label="이메일" value={profile.email} hint="이메일은 변경할 수 없어요" />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
          <Button
            label={isSaving ? '저장하는 중…' : '저장하기'}
            variant="dark"
            onPress={handleSavePress}
            isDisabled={nicknameError !== null || isSaving}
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
  body: {
    flex: 1,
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

export default ProfileEditScreen;
