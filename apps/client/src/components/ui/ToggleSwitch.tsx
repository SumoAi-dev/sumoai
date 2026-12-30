import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@/styles/theme';

interface ToggleSwitchProps {
  isOn: boolean;
  onToggle: (nextIsOn: boolean) => void;
  // 화면 낭독기가 읽을 이름. 예) "새 메시지 알림"
  accessibilityLabel: string;
}

// RN 기본 Switch 는 iOS · Android · 웹마다 모양이 달라서 시안 크기(44 × 26)로 직접 그린다.
function ToggleSwitch({ isOn, onToggle, accessibilityLabel }: ToggleSwitchProps) {
  const handlePress = () => {
    onToggle(!isOn);
  };

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: isOn }}
      onPress={handlePress}
      style={[styles.track, isOn ? styles.trackOn : styles.trackOff]}
    >
      <View style={[styles.knob, isOn ? styles.knobOn : styles.knobOff]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
  },
  trackOn: {
    backgroundColor: theme.color.brand.primary,
  },
  trackOff: {
    backgroundColor: theme.color.border.default,
  },
  knob: {
    position: 'absolute',
    top: 3,
    width: 20,
    height: 20,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
  },
  knobOn: {
    left: 21,
  },
  knobOff: {
    left: 3,
  },
});

export default ToggleSwitch;
