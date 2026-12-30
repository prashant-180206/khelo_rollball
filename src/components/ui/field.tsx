import { Text, TextInput, View, type TextInputProps } from 'react-native';

type FieldProps = {
  label: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  className?: string;
  onChangeText?: (value: string) => void;
  editable?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  multiline?: boolean;
  maxLength?: number;
  testID?: string;
};

export function Field({
  label,
  value,
  placeholder,
  required,
  hint,
  error,
  className = '',
  onChangeText,
  editable,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  autoComplete,
  multiline,
  maxLength,
  testID,
}: FieldProps) {
  const canEdit = editable ?? onChangeText !== undefined;
  return (
    <View className={`gap-1.5 ${className}`}>
      <View className="flex-row items-center gap-1">
        <Text className="text-[13px] font-medium text-foreground">{label}</Text>
        {required ? <Text className="text-[13px] text-danger">*</Text> : null}
      </View>
      <View
        className={`justify-center rounded-lg border px-3 ${
          multiline ? 'min-h-[96px] py-2' : 'h-10'
        } ${
          error
            ? 'border-danger bg-red-50/40'
            : canEdit
              ? 'border-border-strong bg-surface'
              : 'border-border bg-surface-alt'
        }`}
      >
        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#8a919d"
          editable={canEdit}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? 'none'}
          autoComplete={autoComplete}
          multiline={multiline}
          maxLength={maxLength}
          testID={testID}
          textAlignVertical={multiline ? 'top' : 'center'}
          className={`text-sm ${canEdit ? 'text-foreground' : 'text-foreground-secondary'}`}
        />
      </View>
      {error ? <Text className="text-xs text-danger">{error}</Text> : null}
      {hint && !error ? <Text className="text-xs text-foreground-muted">{hint}</Text> : null}
    </View>
  );
}
