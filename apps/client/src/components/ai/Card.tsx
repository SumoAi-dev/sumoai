import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@/styles/theme';

// plain: 흰 바탕 · 연한 파랑 테두리 (AI 의견 줄) / ai: 연파랑 바탕 (요약 카드 · AI 안내)
type CardProps = {
  variant?: 'plain' | 'ai';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

function Card({ variant = 'plain', onPress, style, children }: CardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.base, variant === 'ai' ? styles.ai : styles.plain, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: theme.radius.md, borderWidth: 1 },
  plain: { backgroundColor: theme.color.bg.surface, borderColor: theme.color.brand.primaryLine },
  ai: {
    backgroundColor: theme.color.brand.primarySoft,
    borderColor: theme.color.brand.primaryBorder,
  },
});

export default Card;
