import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import ProfilePhotoField from '@/screens/profile-edit/components/ProfilePhotoField';
import ProfileTextField from '@/screens/profile-edit/components/ProfileTextField';
import { theme } from '@/styles/theme';
import type { Profile } from '@/screens/my-info/profileMock';

interface ProfileEditScreenProps {
  profile: Profile;
  onBackPress: () => void;
  onSave: (nickname: string) => void;
}

function ProfileEditScreen({ profile, onBackPress, onSave }: ProfileEditScreenProps) {
  const insets = useSafeAreaInsets();
  // 입력 중인 닉네임. 저장하기를 눌러야 프로필에 반영되고, 뒤로 가면 버려진다.
  const [nickname, setNickname] = useState(profile.nickname);
  // 공백만 있으면 빈 닉네임으로 본다.
  const trimmedNickname = nickname.trim();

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
          <ProfilePhotoField />
          <ProfileTextField
            label="닉네임"
            value={nickname}
            hint="채팅방에서 다른 멤버에게 보이는 이름이에요"
            onChangeText={setNickname}
          />
          <ProfileTextField label="이메일" value={profile.email} hint="이메일은 변경할 수 없어요" />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
          <Button
            label="저장하기"
            variant="dark"
            onPress={handleSavePress}
            isDisabled={trimmedNickname === ''}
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
