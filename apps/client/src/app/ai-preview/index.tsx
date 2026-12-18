import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_SCREENS } from '@/lib/ai/previewScreens';
import { theme } from '@/styles/theme';

// 개발용: 시안 4 의 AI 화면을 상태별로 열어 보는 목록. /ai-preview 로 연다.
// 채팅방 화면이 생기면 AI 컴포넌트를 그쪽에 붙이고 이 폴더는 지운다.
export default function AiPreviewListScreen() {
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.title}>AI 화면 미리보기</Text>
      <Text style={styles.caption}>시안 4 · 1차 MVP 의 ② AI 흐름 · 가짜 데이터</Text>
      <View style={styles.list}>
        {Object.entries(PREVIEW_SCREENS).map(([key, title]) => (
          <Link key={key} href={{ pathname: '/ai-preview/[screen]', params: { screen: key } }} asChild>
            <Pressable style={styles.row}>
              <Text style={styles.rowText}>{title}</Text>
              <Text style={styles.rowArrow}>›</Text>
            </Pressable>
          </Link>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  title: { ...theme.typography.title22, color: theme.color.text.primary },
  caption: { ...theme.typography.caption13, marginTop: theme.space.xs, color: theme.color.text.tertiary },
  list: { marginTop: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  rowText: { ...theme.typography.body15, flex: 1, color: theme.color.text.primary },
  rowArrow: { fontSize: 18, color: theme.color.text.placeholder },
});
