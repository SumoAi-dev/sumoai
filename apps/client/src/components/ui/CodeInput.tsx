import { EMAIL_CODE_LENGTH } from '@sumo-ai/shared';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '@/styles/theme';

const BOX_INDEXES = Array.from({ length: EMAIL_CODE_LENGTH }, (_, index) => index);

interface CodeInputProps {
  value: string;
  // 숫자만, 최대 6자리로 다듬어서 넘긴다
  onChange: (code: string) => void;
  hasError?: boolean;
  isDisabled?: boolean;
}

// 인증번호 6칸. 칸은 그림이고, 그 위에 투명한 입력칸 하나를 덮었다.
// 입력칸이 하나라서 붙여넣기 · 지우기 · 문자 자동 입력이 따로 처리하지 않아도 동작한다.
function CodeInput({ value, onChange, hasError = false, isDisabled = false }: CodeInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const activeIndex = Math.min(value.length, EMAIL_CODE_LENGTH - 1);

  return (
    <View>
      <View style={styles.boxes} aria-hidden>
        {BOX_INDEXES.map((index) => (
          <View
            key={index}
            style={[
              styles.box,
              isFocused && index === activeIndex && styles.boxActive,
              hasError && styles.boxError,
            ]}
          >
            <Text style={styles.digit}>{value[index] ?? ''}</Text>
          </View>
        ))}
      </View>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH))}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        editable={!isDisabled}
        autoFocus
        caretHidden
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        accessibilityLabel={`인증번호 ${EMAIL_CODE_LENGTH}자리`}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  boxes: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  box: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
  },
  boxActive: {
    borderColor: theme.color.text.primary,
  },
  boxError: {
    borderColor: theme.color.status.error,
  },
  digit: {
    ...theme.typography.title22,
    color: theme.color.text.primary,
  },
  // opacity 를 0 으로 하면 iOS 에서 눌리지 않아서, 글자와 바탕만 투명하게 한다
  input: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
});

export default CodeInput;
