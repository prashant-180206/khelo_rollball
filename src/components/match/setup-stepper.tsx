import { Text, View } from 'react-native';
import { Link } from 'expo-router';

import { setupSteps } from '@/lib/match-data';

type StepRoute = '/' | '/setup/rules' | '/setup/teams' | '/setup/officials';

type SetupStepperProps = {
  activeId: string;
};

export function SetupStepper({ activeId }: SetupStepperProps) {
  const activeIndex = setupSteps.findIndex((s) => s.id === activeId);

  return (
    <View className="w-full gap-1 xl:w-[248px]">
      {setupSteps.map((step, index) => {
        const active = step.id === activeId;
        const done = index < activeIndex;
        return (
          <Link key={step.id} href={step.route as StepRoute} asChild>
            <View className={`flex-row items-center gap-3 rounded-lg px-3 py-2.5 ${active ? 'bg-accent-soft' : ''}`}>
              <View
                className={`h-7 w-7 items-center justify-center rounded-full border ${
                  active
                    ? 'border-accent bg-accent'
                    : done
                      ? 'border-accent bg-accent-soft'
                      : 'border-border-strong bg-surface'
                }`}
              >
                <Text
                  className={`text-[13px] font-semibold ${
                    active ? 'text-white' : done ? 'text-accent' : 'text-foreground-secondary'
                  }`}
                >
                  {done ? '✓' : step.number}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-foreground">{step.title}</Text>
                <Text className="text-xs text-foreground-muted">{step.subtitle}</Text>
              </View>
            </View>
          </Link>
        );
      })}
    </View>
  );
}
