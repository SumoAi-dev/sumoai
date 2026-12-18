export type TextPart = { text: string; isBold: boolean };

// AI 답의 **굵게** 만 나눈다. 짝이 안 맞는 ** 는 그대로 둔다.
export function splitEmphasis(text: string): TextPart[] {
  const parts = text.split('**');
  if (parts.length % 2 === 0) return [{ text, isBold: false }];
  return parts
    .map((part, index) => ({ text: part, isBold: index % 2 === 1 }))
    .filter((part) => part.text !== '');
}
