import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { AppHeader } from '@/components/ui/app-header';

type ScreenShellProps = {
  children: React.ReactNode;
  tone?: 'light' | 'dark';
  scroll?: boolean;
  showHeader?: boolean;
  contentClassName?: string;
  maxWidth?: number;
};

export function ScreenShell({
  children,
  tone = 'light',
  scroll = true,
  showHeader = true,
  contentClassName = '',
  maxWidth = 1320,
}: ScreenShellProps) {
  const bg = tone === 'dark' ? 'bg-[#0c0e12]' : 'bg-[#f5f6f8]';

  return (
    <View className={`flex-1 ${bg} ${tone === 'dark' ? 'dark' : ''}`}>
      <StatusBar style={tone === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView className={`flex-1 ${bg}`} edges={['top', 'left', 'right']}>
        {showHeader ? <AppHeader tone={tone} /> : null}
        {scroll ? (
          <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }}>
            <View
              className={`mx-auto w-full px-4 py-6 md:px-8 ${contentClassName}`}
              style={{ maxWidth }}
            >
              {children}
            </View>
          </ScrollView>
        ) : (
          <View
            className={`mx-auto w-full flex-1 px-4 py-6 md:px-8 ${contentClassName}`}
            style={{ maxWidth }}
          >
            {children}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}
