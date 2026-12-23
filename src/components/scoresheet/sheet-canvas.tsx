import { View } from 'react-native';

import { SHEET_HEIGHT, SHEET_WIDTH } from '@/components/scoresheet/paper-document';

type SheetCanvasProps = {
  scale: number;
  children: React.ReactNode;
};

export function SheetCanvas({ scale, children }: SheetCanvasProps) {
  return (
    <View
      style={{
        width: SHEET_WIDTH * scale,
        height: SHEET_HEIGHT * scale,
        alignSelf: 'center',
      }}
    >
      <View
        style={{
          width: SHEET_WIDTH,
          height: SHEET_HEIGHT,
          transform: [{ scale }],
          transformOrigin: 'top left',
          shadowColor: '#0f172a',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.1,
          shadowRadius: 18,
          elevation: 4,
        }}
        className="overflow-hidden rounded-[3px] border border-slate-200 bg-white"
      >
        {children}
      </View>
    </View>
  );
}
