import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { splitEmphasis } from '@/lib/ai/emphasis';
import { FONT_FAMILY } from '@/styles/theme';

// **굵게** 부분만 Medium 으로 그리는 Text
type EmphasisTextProps = { text: string; style?: StyleProp<TextStyle> };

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
