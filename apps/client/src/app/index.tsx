import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 개발 중에 폰(Expo Go)에서도 화면을 눌러 볼 수 있게 둔 바로가기. 개발 중(__DEV__)에만 보인다.
const DEV_SCREENS: { label: string; href: Href }[] = [
  { label: '투표하기 (진행 중)', href: '/vote/open' },
  { label: '투표 결과 (종료)', href: '/vote/closed' },
  { label: '투표 만들기', href: '/vote/create' },
  { label: '투표 수정', href: '/vote/edit/open' },
  { label: '내 정보', href: '/my-info' },
  { label: 'AI 패널 (미리보기)', href: '/ai-preview' },
];

// 로그인한 뒤 처음 보이는 화면. 채팅방 목록(/rooms)이 들어오면 그 화면으로 넘긴다.
// TODO: 채팅방 목록이 머지되면 <Redirect href="/rooms" /> 로 바꾸기
export default function HomeScreen() {
  return (
    <View style={styles.main}>
      <Text style={styles.title}>Sumo_AI</Text>
      {__DEV__ ? (
        <View style={styles.devLinks}>
          <Text style={styles.devTitle}>(개발용) 화면 바로가기</Text>
          {DEV_SCREENS.map((screen) => (
            <Link key={screen.label} href={screen.href} style={styles.devLink}>
              {screen.label}
            </Link>
          ))}
        </View>
      ) : null}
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
  devLinks: {
    marginTop: theme.space.xxl,
    alignItems: 'center',
    gap: theme.space.md,
  },
  devTitle: {
    ...theme.typography.caption13,
    color: theme.color.text.placeholder,
  },
  devLink: {
    ...theme.typography.body15,
    color: theme.color.brand.primary,
    paddingVertical: theme.space.xs,
  },
});
