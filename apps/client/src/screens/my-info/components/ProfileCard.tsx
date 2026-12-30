import type { LoginProvider } from '@sumo-ai/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Avatar from '@/components/ui/Avatar';
import GoogleLogo from '@/components/ui/icons/GoogleLogo';
import { theme } from '@/styles/theme';

// 글자가 작아서 눌리는 범위만 넓힌다.
const EDIT_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

interface ProfileCardProps {
  name: string;
  email: string;
  loginProvider: LoginProvider;
  onEditPress: () => void;
}

// 사진 자리 + 이름 + 이메일 + 가입한 방법 배지 + 수정
function ProfileCard({ name, email, loginProvider, onEditPress }: ProfileCardProps) {
  return (
    <View style={styles.card}>
      <Avatar name={name} size="lg" />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {email}
        </Text>
        <View style={styles.providerBadge}>
          {loginProvider === 'google' ? <GoogleLogo /> : null}
          <Text style={styles.providerLabel}>
            {loginProvider === 'google' ? 'Google 계정' : '이메일 계정'}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="프로필 수정"
        onPress={onEditPress}
        hitSlop={EDIT_HIT_SLOP}
        style={styles.editButton}
      >
        <Text style={styles.editLabel}>수정</Text>
        <Text style={styles.editArrow}>›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: theme.space.lg,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    borderRadius: 14,
  },
  texts: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    ...theme.typography.title18,
    color: theme.color.text.primary,
  },
  email: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
    marginTop: 2,
  },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: theme.space.xs,
    marginTop: 6,
    paddingVertical: 2,
    paddingHorizontal: theme.space.sm,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: 4,
    backgroundColor: theme.color.bg.surface,
  },
  providerLabel: {
    ...theme.typography.tiny11,
    color: theme.color.text.secondary,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  editLabel: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
  editArrow: {
    fontSize: 18,
    color: theme.color.icon.muted,
  },
});

export default ProfileCard;
