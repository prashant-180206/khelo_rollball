import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScreenShell } from '@/components/ui/screen-shell';

type AuthRequiredProps = {
  title?: string;
  message?: string;
};

export function AuthRequired({
  title = 'Sign in to continue',
  message = 'This workspace is role-based. Sign in with a team admin, coach, player, match admin or committee account to view these screens.',
}: AuthRequiredProps) {
  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="mx-auto w-full max-w-[560px] py-10">
        <Card className="items-center gap-4 p-8">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Text className="text-lg font-bold text-accent-text">ID</Text>
          </View>
          <View className="items-center gap-1.5">
            <Text className="text-center text-xl font-semibold text-foreground">{title}</Text>
            <Text className="text-center text-sm leading-6 text-foreground-secondary">
              {message}
            </Text>
          </View>
          <View className="w-full flex-row flex-wrap justify-center gap-2 pt-1">
            <Button
              label="Sign in"
              variant="primary"
              className="min-w-[160px]"
              onPress={() => router.push('/auth/login')}
            />
            <Button
              label="Team admin sign up"
              className="min-w-[160px]"
              onPress={() => router.push('/auth/signup')}
            />
          </View>
          <Button
            label="Back to start screen"
            variant="ghost"
            onPress={() => router.push('/')}
          />
        </Card>
      </View>
    </ScreenShell>
  );
}
