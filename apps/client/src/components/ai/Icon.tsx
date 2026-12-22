import { StyleSheet, View, type ViewStyle } from 'react-native';
import { theme } from '@/styles/theme';

// 시안의 선 아이콘을 View 테두리로 그린 것.
// ponytail: react-native-svg 설치가 이 PC 의 pnpm 에서 계속 실패해서 View 로 대신했다. 설치되면 시안 SVG path 로 바꾼다.
type IconName = 'chevronDown' | 'chevronUp' | 'chevronLeft' | 'close' | 'send' | 'check';

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

function Icon({ name, size = 18, color = theme.color.text.primary, strokeWidth = 2 }: IconProps) {
  return (
    <View style={[styles.box, { width: size, height: size }]} pointerEvents="none">
      {renderShape(name, size, color, strokeWidth)}
    </View>
  );
}

function renderShape(name: IconName, size: number, color: string, stroke: number) {
  const line = { borderColor: color, borderRightWidth: stroke, borderBottomWidth: stroke };

  if (name === 'close') {
    const bar: ViewStyle = {
      position: 'absolute',
      width: size * 0.78,
      height: stroke,
      borderRadius: stroke,
      backgroundColor: color,
    };
    return (
      <>
        <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
        <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
      </>
    );
  }

  if (name === 'check') {
    return (
      <View
        style={[
          line,
          {
            width: size * 0.32,
            height: size * 0.6,
            transform: [{ translateY: -size * 0.08 }, { rotate: '45deg' }],
          },
        ]}
      />
    );
  }

  if (name === 'send') {
    // 시안의 '되돌아가는 화살표': 위에서 내려와 왼쪽으로 꺾인다.
    return (
      <>
        <View
          style={[
            line,
            {
              position: 'absolute',
              top: size * 0.2,
              right: size * 0.22,
              width: size * 0.55,
              height: size * 0.42,
              borderBottomRightRadius: size * 0.14,
            },
          ]}
        />
        <View
          style={{
            position: 'absolute',
            left: size * 0.2,
            top: size * 0.47,
            width: size * 0.26,
            height: size * 0.26,
            borderColor: color,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </>
    );
  }

  const rotate = { chevronDown: '45deg', chevronUp: '-135deg', chevronLeft: '135deg' }[name];
  const shift = { chevronDown: -size * 0.1, chevronUp: size * 0.1, chevronLeft: 0 }[name];
  const shiftX = name === 'chevronLeft' ? size * 0.1 : 0;
  return (
    <View
      style={[
        line,
        {
          width: size * 0.44,
          height: size * 0.44,
          transform: [{ translateX: shiftX }, { translateY: shift }, { rotate }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});

export default Icon;
