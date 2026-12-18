import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { FONT_FAMILY } from '@/styles/theme';

// **굵게** 부분만 Medium 으로 그리는 Text. 짝이 안 맞는 ** 는 그대로 둔다.
type EmphasisTextProps = { text: string; style?: StyleProp<TextStyle> };

function splitEmphasis(text: string) {
  const parts = text.split('**');
  if (parts.length % 2 === 0) return [{ text, isBold: false }];
  return parts
    .map((part, index) => ({ text: part, isBold: index % 2 === 1 }))
    .filter((part) => part.text !== '');
}

function EmphasisText({ text, style }: EmphasisTextProps) {
  return (
    <Text style={style}>
      {splitEmphasis(text).map((part, index) => (
        <Text key={index} style={part.isBold && styles.bold}>
          {part.text}
        </Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  bold: { fontFamily: FONT_FAMILY.medium },
});

export default EmphasisText;
