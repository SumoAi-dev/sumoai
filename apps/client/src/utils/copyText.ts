import * as Clipboard from 'expo-clipboard';
import { Platform } from 'react-native';

// 웹에서 문제 발생해 해당 방식 해결 함수 제작
// 새 복사 방식이 막힌 브라우저에서 쓰는 예전 방식. 복사됐으면 true
function copyWithTextArea(text: string): boolean {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  document.body.append(textArea);
  textArea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textArea.remove();
  }
}

// 글자를 복사한다. 복사됐으면 true
// 웹에서는 expo-clipboard 를 쓰지 않는다. 예전 방식으로 넘어가면 실패해도 true 를 돌려주기 때문이다.
export async function copyText(text: string): Promise<boolean> {
  if (Platform.OS !== 'web') {
    return Clipboard.setStringAsync(text);
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithTextArea(text);
  }
}
