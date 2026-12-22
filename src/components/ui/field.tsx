import { Text, TextInput, View } from 'react-native';

type FieldProps = {
  label: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  className?: string;
};

export function Field({ label, value, placeholder, required, hint, className = '' }: FieldProps) {
  return (
    <View className={`gap-1.5 ${className}`}>
      <View className="flex-row items-center gap-1">
        <Text className="text-[13px] font-medium text-foreground">{label}</Text>
        {required ? <Text className="text-[13px] text-danger">*</Text> : null}
      </View>
      <View className="h-10 justify-center rounded-lg border border-border-strong bg-surface px-3">
        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#8a919d"
          editable={false}
          className="text-sm text-foreground"
        />
      </View>
      {hint ? <Text className="text-xs text-foreground-muted">{hint}</Text> : null}
    </View>
  );
}
