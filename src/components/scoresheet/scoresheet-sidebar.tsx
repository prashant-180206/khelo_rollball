import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { SignatureScribble } from '@/components/scoresheet/signature-scribble';
import {
  scoresheetMeta,
  scoresheetSignOffs,
  type SignOff,
} from '@/lib/scoresheet-data';

type ScoresheetSidebarProps = {
  signedIds: string[];
  locked: boolean;
  onSign: (id: string) => void;
  onVerify: () => void;
};

function CheckCircle({ passed }: { passed: boolean }) {
  return (
    <View
      className={`h-5 w-5 items-center justify-center rounded-full ${
        passed ? 'bg-emerald-100' : 'bg-slate-100'
      }`}
    >
      <Text
        className={`text-[11px] font-bold ${passed ? 'text-emerald-700' : 'text-slate-400'}`}
      >
        ✓
      </Text>
    </View>
  );
}

function PencilIcon() {
  return (
    <View className="h-3 w-3 items-center justify-center">
      <View
        className="h-[1.5px] w-3 rounded-full bg-foreground-secondary"
        style={{ transform: [{ rotate: '-45deg' }] }}
      />
      <View
        className="absolute bottom-[1px] right-0 h-[3px] w-[3px] rounded-[1px] bg-foreground-secondary"
        style={{ transform: [{ rotate: '-45deg' }] }}
      />
    </View>
  );
}

export function ScoresheetSidebar({
  signedIds,
  locked,
  onSign,
  onVerify,
}: ScoresheetSidebarProps) {
  const signedCount = scoresheetSignOffs.filter((item) => signedIds.includes(item.id)).length;
  const allSigned = signedCount === scoresheetSignOffs.length;
  const canVerify = allSigned && !locked;
  const verifyLabel = locked ? 'Verified & locked' : 'Verify and lock';

  return (
    <View className="gap-4">
      <Card className="p-4">
        <Text className="text-[15px] font-semibold text-foreground">Verification</Text>
        <Text className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-foreground-muted">
          Match record
        </Text>

        <View className="mt-4 gap-3">
          {scoresheetMeta.verification.map((item) => (
            <View key={item.id} className="flex-row items-center justify-between gap-2">
              <View className="flex-1 flex-row items-center gap-2">
                <CheckCircle passed />
                <Text className="text-[12px] text-foreground-secondary" numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
              <Text className="text-[11px] font-medium text-foreground-muted">{item.value}</Text>
            </View>
          ))}
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-1 flex-row items-center gap-2">
              <CheckCircle passed={allSigned} />
              <Text className="text-[12px] text-foreground-secondary" numberOfLines={1}>
                Signatures collected
              </Text>
            </View>
            <Text className="text-[11px] font-medium text-foreground-muted">
              {signedCount} of {scoresheetSignOffs.length}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onVerify}
          disabled={!canVerify}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canVerify }}
          className={`mt-4 h-10 flex-row items-center justify-center rounded-lg ${
            locked ? 'bg-emerald-600' : canVerify ? 'bg-accent' : 'bg-accent/40'
          }`}
        >
          <Text className="text-[13px] font-semibold text-white">{verifyLabel}</Text>
        </Pressable>

        <Text className="mt-2.5 text-[11px] leading-4 text-foreground-muted">
          {locked
            ? 'This scoresheet is verified and locked for corrections.'
            : 'Available once the match is complete and every assigned official has signed.'}
        </Text>
      </Card>

      <Card className="p-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-[15px] font-semibold text-foreground">Sign-off</Text>
          <Text className="text-[13px] font-medium text-foreground-muted">
            {signedCount}/{scoresheetSignOffs.length}
          </Text>
        </View>

        <View className="mt-1">
          {scoresheetSignOffs.map((item: SignOff, index: number) => {
            const signed = signedIds.includes(item.id);
            return (
              <View
                key={item.id}
                className={`flex-row items-center justify-between gap-2 py-2.5 ${
                  index > 0 ? 'border-t border-border' : ''
                }`}
              >
                <View className="flex-1">
                  <Text className="text-[10.5px] text-foreground-muted">{item.role}</Text>
                  <Text className="mt-0.5 text-[12.5px] font-semibold text-foreground">
                    {item.name}
                  </Text>
                </View>
                {signed ? (
                  <SignatureScribble width={56} tone="dark" />
                ) : (
                  <Pressable
                    onPress={() => onSign(item.id)}
                    disabled={locked}
                    accessibilityRole="button"
                    accessibilityLabel={`Sign as ${item.role} ${item.name}`}
                    className="flex-row items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 active:bg-surface-alt"
                  >
                    <PencilIcon />
                    <Text className="text-[11px] font-semibold text-foreground">Sign</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}
