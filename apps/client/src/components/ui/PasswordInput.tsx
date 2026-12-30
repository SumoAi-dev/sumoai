import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import FormTextField from '@/components/ui/FormTextField';
import EyeIcon from '@/components/ui/icons/EyeIcon';

type PasswordInputProps = Omit<
  ComponentProps<typeof FormTextField>,
  'right' | 'secureTextEntry' | 'autoCapitalize' | 'autoCorrect'
>;

// 비밀번호 칸. 눈 아이콘으로 글자를 보이거나 가린다. 칸마다 따로 켜고 꺼진다.
// 같은 입력칸에서 secureTextEntry 만 바꾸므로 입력한 글자는 그대로 남는다.
function PasswordInput(props: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <FormTextField
      {...props}
      secureTextEntry={!isVisible}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isVisible ? '비밀번호 숨기기' : '비밀번호 보기'}
          onPress={() => setIsVisible((current) => !current)}
          style={styles.toggle}
        >
          <EyeIcon isCrossed={isVisible} />
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  toggle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PasswordInput;
