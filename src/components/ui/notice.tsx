import { Text, View } from 'react-native';

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const TONE_STYLES: Record<NoticeTone, { box: string; title: string; body: string }> = {
  info: {
    box: 'border-blue-200 bg-blue-50',
    title: 'text-blue-800',
    body: 'text-blue-700',
  },
  success: {
    box: 'border-emerald-200 bg-emerald-50',
    title: 'text-emerald-800',
    body: 'text-emerald-700',
  },
  warning: {
    box: 'border-amber-200 bg-amber-50',
    title: 'text-amber-800',
    body: 'text-amber-700',
  },
  danger: {
    box: 'border-red-200 bg-red-50',
    title: 'text-red-800',
    body: 'text-red-700',
  },
};

type NoticeProps = {
  tone?: NoticeTone;
  title?: string;
  message: string;
  className?: string;
};

export function Notice({ tone = 'info', title, message, className = '' }: NoticeProps) {
  const style = TONE_STYLES[tone];
  return (
    <View className={`rounded-lg border px-4 py-3 ${style.box} ${className}`}>
      {title ? <Text className={`text-sm font-semibold ${style.title}`}>{title}</Text> : null}
      <Text className={`text-[13px] leading-5 ${style.body}`}>{message}</Text>
    </View>
  );
}
