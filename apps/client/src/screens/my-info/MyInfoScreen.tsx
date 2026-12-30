import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BottomTabBar, { type TabKey } from '@/components/ui/BottomTabBar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import NotificationSettingRow from '@/screens/my-info/components/NotificationSettingRow';
import ProfileCard from '@/screens/my-info/components/ProfileCard';
import { theme } from '@/styles/theme';
import type { MyInfo, NotificationKey } from '@/mocks/myInfoMock';
import type { Profile } from '@/mocks/profileMock';

// 글자가 작아서 눌리는 범위만 넓힌다.
const LINK_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

interface MyInfoScreenProps {
  profile: Profile;
  myInfo: MyInfo;
  onEditProfilePress: () => void;
  onTermsPress: () => void;
  onAdminPress: () => void;
  onLogout: () => void;
  onWithdraw: () => void;
  onTabPress: (tab: TabKey) => void;
}

function MyInfoScreen({
  profile,
  myInfo,
  onEditProfilePress,
  onTermsPress,
  onAdminPress,
  onLogout,
  onWithdraw,
  onTabPress,
}: MyInfoScreenProps) {
  // 스위치는 누르면 바로 바뀐다. 서버 저장은 아직 없고 화면 안에서만 바뀐다.
  const [notificationSettings, setNotificationSettings] = useState(myInfo.notificationSettings);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isWithdrawDialogOpen, setIsWithdrawDialogOpen] = useState(false);

  const handleLogoutPress = () => {
    setIsLogoutDialogOpen(true);
  };

  const handleLogoutCancel = () => {
    setIsLogoutDialogOpen(false);
  };

  const handleLogoutConfirm = () => {
    // TODO(백엔드): 로그아웃 요청이 실패하면 "로그아웃 실패" 화면
    console.log('[me.logout] 로그아웃');
    setIsLogoutDialogOpen(false);
    // 로그아웃되면 _layout 이 로그인 후 화면 묶음을 없애고 로그인 화면을 보여 준다.
    onLogout();
  };

  const handleWithdrawPress = () => {
    setIsWithdrawDialogOpen(true);
  };

  const handleWithdrawCancel = () => {
    setIsWithdrawDialogOpen(false);
  };

  const handleWithdrawConfirm = () => {
    // TODO(백엔드): 탈퇴 요청이 실패하면 오류 안내
    setIsWithdrawDialogOpen(false);
    onWithdraw();
  };

  const handleNotificationToggle = (key: NotificationKey, nextIsEnabled: boolean) => {
    console.log('[me.notification]', key, nextIsEnabled ? '켜기' : '끄기');
    setNotificationSettings((settings) =>
      settings.map((setting) =>
        setting.key === key ? { ...setting, isEnabled: nextIsEnabled } : setting,
      ),
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          내 정보
        </Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <ProfileCard
          name={profile.nickname}
          email={profile.email}
          loginProvider={profile.loginProvider}
          onEditPress={onEditProfilePress}
        />

        <Text style={styles.sectionLabel} accessibilityRole="header">
          알림
        </Text>
        <View>
          {notificationSettings.map((setting, index) => (
            <NotificationSettingRow
              key={setting.key}
              title={setting.title}
              description={setting.description}
              isEnabled={setting.isEnabled}
              onToggle={(nextIsEnabled) => handleNotificationToggle(setting.key, nextIsEnabled)}
              hasDivider={index < notificationSettings.length - 1}
            />
          ))}
        </View>

        <View style={styles.links}>
          <Pressable accessibilityRole="link" onPress={onTermsPress} hitSlop={LINK_HIT_SLOP}>
            <Text style={styles.link}>이용약관</Text>
          </Pressable>
          <Text style={styles.linkSeparator}>|</Text>
          <Pressable accessibilityRole="link" onPress={onAdminPress} hitSlop={LINK_HIT_SLOP}>
            <Text style={styles.link}>신고 관리</Text>
          </Pressable>
          <Text style={styles.linkSeparator}>|</Text>
          <Pressable accessibilityRole="button" onPress={handleLogoutPress} hitSlop={LINK_HIT_SLOP}>
            <Text style={styles.link}>로그아웃</Text>
          </Pressable>
          <Text style={styles.linkSeparator}>|</Text>
          <Pressable
            accessibilityRole="button"
            onPress={handleWithdrawPress}
            hitSlop={LINK_HIT_SLOP}
          >
            <Text style={styles.link}>회원 탈퇴</Text>
          </Pressable>
        </View>
      </ScrollView>

      <BottomTabBar activeTab="me" onTabPress={onTabPress} />

      <ConfirmDialog
        isVisible={isLogoutDialogOpen}
        title="로그아웃할까요?"
        cancelLabel="취소"
        confirmLabel="로그아웃"
        onCancel={handleLogoutCancel}
        onConfirm={handleLogoutConfirm}
      />

      <ConfirmDialog
        isVisible={isWithdrawDialogOpen}
        title="정말 탈퇴할까요?"
        description={'들어가 있던 채팅방에서 모두 나가고\n이 계정으로 다시 볼 수 없어요.'}
        cancelLabel="취소"
        confirmLabel="탈퇴하기"
        cancelVariant="muted"
        confirmVariant="danger"
        onCancel={handleWithdrawCancel}
        onConfirm={handleWithdrawConfirm}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  header: {
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.xl,
  },
  title: {
    ...theme.typography.display28,
    color: theme.color.text.primary,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingTop: theme.space.lg,
    paddingHorizontal: theme.space.xl,
  },
  sectionLabel: {
    ...theme.typography.caption13Medium,
    color: theme.color.text.tertiary,
    marginTop: 18,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    paddingTop: 18,
    paddingBottom: 20,
  },
  link: {
    ...theme.typography.caption13,
    color: theme.color.text.secondary,
  },
  linkSeparator: {
    ...theme.typography.caption13,
    color: theme.color.border.default,
  },
});

export default MyInfoScreen;
