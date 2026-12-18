import { View } from 'react-native';
import { theme } from '@/styles/theme';

// 시안의 AI 아이콘(위에서 본 모아이: 굵은 원 + 가운데 점 + 아래 꼭지)을 View 로 그린 것.
// 좌표는 시안 SVG(24 x 24) 값을 size 에 맞춰 줄인다.
// ponytail: react-native-svg 가 들어오면 시안 SVG 그대로 바꾼다.
type AiMarkProps = { size?: number; color?: string };

function AiMark({ size = 18, color = theme.color.brand.primary }: AiMarkProps) {
  const unit = size / 24;
  const ring = 17.6 * unit;
  const dot = 8.2 * unit;

  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      <View
        style={{
          position: 'absolute',
          top: 1.6 * unit,
          left: 3.2 * unit,
          width: ring,
          height: ring,
          borderRadius: ring / 2,
          borderWidth: 2.6 * unit,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }} />
      </View>
      <View
        style={{
          position: 'absolute',
          top: 17.4 * unit,
          left: 10.1 * unit,
          width: 3.8 * unit,
          height: 4.2 * unit,
          borderBottomLeftRadius: unit,
          borderBottomRightRadius: unit,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export default AiMark;
