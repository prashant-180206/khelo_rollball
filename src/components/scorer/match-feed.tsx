import { Pressable, Text, View } from 'react-native';

import type { FeedEntry } from '@/lib/scorer-data';
import { Card } from '@/components/ui/card';
import { FeedIcon } from '@/components/scorer/icons';

type MatchFeedProps = {
  entries: FeedEntry[];
};

export function MatchFeed({ entries }: MatchFeedProps) {
  return (
    <Card className="w-full overflow-hidden xl:w-[400px] 2xl:w-[460px]">
      <View className="flex-row items-center justify-between gap-3 px-5 py-4">
        <View className="flex-row items-baseline gap-2">
          <Text className="text-base font-semibold text-foreground">Match feed</Text>
          <Text className="text-[13px] text-foreground-muted">{entries.length} entries</Text>
        </View>
        <Pressable className="flex-row items-center gap-1.5 rounded-lg border border-border-strong/70 bg-surface-alt px-3 py-2 active:bg-surface-muted">
          <Text className="text-[15px] leading-none text-foreground-secondary">↺</Text>
          <Text className="text-[13px] font-medium text-foreground-secondary">Undo last</Text>
        </Pressable>
      </View>

      <View className="border-t border-border">
        {entries.map((entry, index) => (
          <View
            key={entry.time + entry.title}
            className={`flex-row items-start gap-3 px-5 py-4 ${
              index === entries.length - 1 ? '' : 'border-b border-border'
            }`}
          >
            <View className="w-10">
              <Text className="text-xs font-semibold text-foreground">{entry.time}</Text>
              <Text className="mt-0.5 text-[11px] text-foreground-muted">{entry.period}</Text>
            </View>

            <View className="w-4 items-center pt-1">
              <FeedIcon kind={entry.kind} />
            </View>

            <View className="flex-1 flex-row gap-2">
              <View
                className="w-[2px] self-stretch rounded-full"
                style={{ backgroundColor: entry.team === 'MAH' ? '#3b82f6' : '#ef4444' }}
              />
              <View className="flex-1">
                <View className="flex-row items-start gap-1.5">
                  <View
                    className={`mt-0.5 rounded px-1.5 py-0.5 ${
                      entry.team === 'MAH' ? 'bg-blue-500/20' : 'bg-red-500/15'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-bold leading-3 ${
                        entry.team === 'MAH' ? 'text-blue-300' : 'text-red-300'
                      }`}
                    >
                      {entry.team}
                    </Text>
                  </View>
                  <Text className="flex-1 text-[13px] font-medium leading-5 text-foreground">
                    {entry.title}
                  </Text>
                </View>
                <Text className="mt-1 text-xs leading-5 text-foreground-muted">{entry.detail}</Text>
              </View>
            </View>

            <View className="flex-row items-center gap-2 pt-0.5">
              <Pressable className="h-6 w-6 items-center justify-center">
                <Text className="text-[15px] leading-none text-foreground-muted">✎</Text>
              </Pressable>
              <Pressable className="h-6 w-6 items-center justify-center">
                <Text className="text-[15px] leading-none text-foreground-muted">↺</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}
