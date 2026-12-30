import { Pressable, Text, View } from 'react-native';

import type { ScoresheetData } from '@/lib/scoresheet-data';

type ScoresheetToolbarProps = {
  zoom: number;
  busy: 'print' | 'pdf' | null;
  locked: boolean;
  data: ScoresheetData;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
};

function MinusIcon() {
  return <View className="h-[1.5px] w-3 rounded-full bg-foreground-secondary" />;
}

function PlusIcon() {
  return (
    <View className="h-3 w-3 items-center justify-center">
      <View className="h-[1.5px] w-3 rounded-full bg-foreground-secondary" />
      <View className="absolute h-3 w-[1.5px] rounded-full bg-foreground-secondary" />
    </View>
  );
}

function PrinterIcon() {
  return (
    <View className="h-4 w-4 items-center justify-center">
      <View className="h-[6px] w-[8px] rounded-[1px] border border-foreground-secondary" />
      <View className="mt-[1px] h-[8px] w-4 items-center justify-center gap-[2px] rounded-[2px] border border-foreground-secondary bg-surface">
        <View className="h-[1px] w-2 rounded-full bg-foreground-secondary" />
        <View className="h-[3px] w-[7px] rounded-[1px] border border-foreground-secondary bg-surface" />
      </View>
    </View>
  );
}

function DownloadIcon() {
  return (
    <View className="h-4 w-4 items-center justify-center">
      <View className="h-[8px] w-[1.5px] rounded-full bg-white" />
      <View
        className="absolute left-[4px] top-[5px] h-[1.5px] w-[5px] rounded-full bg-white"
        style={{ transform: [{ rotate: '45deg' }] }}
      />
      <View
        className="absolute right-[4px] top-[5px] h-[1.5px] w-[5px] rounded-full bg-white"
        style={{ transform: [{ rotate: '-45deg' }] }}
      />
      <View className="absolute bottom-[1px] h-[1.5px] w-[13px] rounded-full bg-white" />
    </View>
  );
}

export function ScoresheetToolbar({
  zoom,
  busy,
  locked,
  data,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onPrint,
  onDownloadPdf,
}: ScoresheetToolbarProps) {
  const disabled = busy !== null;

  return (
    <View className="flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
      <View className="flex-row flex-wrap items-center gap-2.5">
        <Text className="text-[18px] font-semibold tracking-tight text-foreground">
          Official scoresheet
        </Text>
        <View
          className={`rounded-md px-2 py-0.5 ${
            locked ? 'bg-emerald-100' : 'bg-amber-100'
          }`}
        >
          <Text
            className={`text-[11px] font-semibold ${
              locked ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {locked ? 'Verified & locked' : 'Awaiting sign-off'}
          </Text>
        </View>
        <Text className="text-[11px] font-medium text-foreground-muted">
          {data.meta.matchCode}
        </Text>
      </View>

      <View className="flex-row flex-wrap items-center gap-2">
        <View className="h-9 flex-row items-center overflow-hidden rounded-lg border border-border bg-surface">
          <Pressable
            onPress={onZoomOut}
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
            className="h-9 w-8 items-center justify-center active:bg-surface-alt"
          >
            <MinusIcon />
          </Pressable>
          <Pressable
            onPress={onResetZoom}
            accessibilityRole="button"
            accessibilityLabel="Fit scoresheet to screen"
            className="h-9 min-w-[50px] items-center justify-center border-x border-border px-2 active:bg-surface-alt"
          >
            <Text className="text-[12px] font-medium text-foreground">
              {Math.round(zoom * 100)}%
            </Text>
          </Pressable>
          <Pressable
            onPress={onZoomIn}
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
            className="h-9 w-8 items-center justify-center active:bg-surface-alt"
          >
            <PlusIcon />
          </Pressable>
        </View>

        <Pressable
          onPress={onPrint}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Print scoresheet"
          className={`h-9 flex-row items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 active:bg-surface-alt ${
            disabled ? 'opacity-60' : ''
          }`}
        >
          <PrinterIcon />
          <Text className="text-[12px] font-semibold text-foreground">
            {busy === 'print' ? 'Preparing…' : 'Print'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onDownloadPdf}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Download scoresheet PDF"
          className={`h-9 flex-row items-center gap-1.5 rounded-lg bg-accent px-3.5 active:opacity-80 ${
            disabled ? 'opacity-60' : ''
          }`}
        >
          <DownloadIcon />
          <Text className="text-[12px] font-semibold text-white">
            {busy === 'pdf' ? 'Generating…' : 'Download PDF'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
