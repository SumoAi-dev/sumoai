import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 자리만 잡아 둔 첫 화면. 실제 화면을 만들 때 바꾼다.
export default function HomeScreen() {
  return (
    <View style={styles.main}>
      <Text style={styles.title}>Sumo_AI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.typography.display28,
    color: theme.color.text.primary,
  },
});
