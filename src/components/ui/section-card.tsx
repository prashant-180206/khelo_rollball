import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';

type SectionCardProps = {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
};

export function SectionCard({ title, subtitle, children, className = '' }: SectionCardProps) {
  return (
    <Card className={className}>
      <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
        <Text className="text-base font-semibold text-foreground">{title}</Text>
        {subtitle ? (
          <Text className="rounded bg-surface-muted px-2 py-0.5 text-xs text-foreground-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View className="p-5">{children}</View>
    </Card>
  );
}
