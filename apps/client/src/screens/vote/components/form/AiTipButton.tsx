import { Pressable, StyleSheet } from 'react-native';
import AiMarkIcon from '@/components/ui/icons/AiMarkIcon';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 안내 박스가 열렸을 때의 버튼 바탕
const OPEN_BACKGROUND = '#e8eefd';

interface AiTipButtonProps {
  isOpen: boolean;
  onPress: () => void;
}

// "주제" 옆 작은 AI 버튼. 누르면 맨 위 AI 안내 박스를 열고 닫는다.
function AiTipButton({ isOpen, onPress }: AiTipButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="AI가 채팅을 읽고 투표를 만들었어요"
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      hitSlop={10}
      style={[styles.button, isOpen && styles.buttonOpen]}
    >
      <AiMarkIcon size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonOpen: {
    borderColor: theme.color.brand.primary,
    backgroundColor: OPEN_BACKGROUND,
  },
});

export default AiTipButton;
