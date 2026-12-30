import { StyleSheet, Text, View } from 'react-native';
import CameraIcon from '@/components/ui/icons/CameraIcon';
import PlusIcon from '@/components/ui/icons/PlusIcon';
import { theme } from '@/styles/theme';

// 사진 자리 (점선 동그라미 + 카메라 + 오른쪽 아래 검정 +). 아직 모양만 있고 눌러도 아무 일이 없다.
// TODO: 사진 고르기 (expo-image-picker)
function ProfilePhotoField() {
  return (
    <View style={styles.container}>
      <View style={styles.circle}>
        <CameraIcon />
        <View style={styles.plus}>
          <PlusIcon />
        </View>
      </View>
      <Text style={styles.hint}>* 채팅방에 보일 사진을 추가해주세요.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 10,
  },
  circle: {
    width: 92,
    height: 92,
    borderRadius: theme.radius.full,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: theme.color.icon.muted,
    backgroundColor: theme.color.bg.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
});

export default ProfilePhotoField;
