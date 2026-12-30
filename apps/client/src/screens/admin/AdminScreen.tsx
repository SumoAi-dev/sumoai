import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import { theme } from '@/styles/theme';

interface AdminScreenProps {
  onLogoutPress: () => void;
  isLoggingOut: boolean;
}

// 관리자 첫 화면. 지금은 빈 자리이고, 관리자 기능 담당이 채운다.
function AdminScreen({ onLogoutPress, isLoggingOut }: AdminScreenProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title} accessibilityRole="header">
        관리자
      </Text>
      <View style={styles.body}>
        <Text style={styles.note}>관리자 화면은 준비 중이에요.</Text>
      </View>
      <View style={styles.footer}>
        <Button label="로그아웃" variant="dark" onPress={onLogoutPress} isDisabled={isLoggingOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  title: {
    ...theme.typography.title22,
    color: theme.color.text.primary,
    paddingTop: theme.space.lg,
    paddingHorizontal: theme.space.xl,
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { ...theme.typography.body15, color: theme.color.text.tertiary },
  footer: { paddingHorizontal: theme.space.xl, paddingBottom: theme.space.xl },
});

export default AdminScreen;
