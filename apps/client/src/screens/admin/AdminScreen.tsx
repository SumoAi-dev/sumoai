import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import { theme } from '@/styles/theme';

interface AdminScreenProps {
  onReportsPress: () => void;
  onLogoutPress: () => void;
  isLoggingOut: boolean;
}

// 관리자 첫 화면. 관리자 기능이 늘어나면 여기에 버튼을 더한다.
function AdminScreen({ onReportsPress, onLogoutPress, isLoggingOut }: AdminScreenProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title} accessibilityRole="header">
        관리자
      </Text>
      <View style={styles.body}>
        <Button label="신고 관리" variant="dark" onPress={onReportsPress} />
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
  body: { flex: 1, padding: theme.space.xl },
  footer: { paddingHorizontal: theme.space.xl, paddingBottom: theme.space.xl },
});

export default AdminScreen;
