import { View } from 'react-native';

type SignatureScribbleProps = {
  width?: number;
  tone?: 'light' | 'dark';
};

export function SignatureScribble({ width = 64, tone = 'light' }: SignatureScribbleProps) {
  const color = tone === 'dark' ? '#334155' : '#1e293b';

  return (
    <View style={{ width, height: 18 }} className="items-center justify-center">
      <View
        style={{
          position: 'absolute',
          left: 2,
          top: 5,
          width: width * 0.62,
          height: 1.5,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: '-7deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: width * 0.16,
          top: 10,
          width: width * 0.7,
          height: 1.5,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: '4deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: width * 0.34,
          top: 13,
          width: width * 0.5,
          height: 1.2,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: '-3deg' }],
        }}
      />
    </View>
  );
}
