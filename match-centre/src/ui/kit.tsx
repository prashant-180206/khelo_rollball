// Shared UI components. Large touch targets (>= 48 px) because the scorer
// works standing up, often on a tablet, under time pressure. Square-ish corners,
// hairline rules and condensed capitals: the look of a printed score sheet.
import { Ionicons } from '@expo/vector-icons';
import React, { type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle, useWindowDimensions,
} from 'react-native';
import { family, font, onColor, radius, space, useTheme, type FontKind, type Weight } from './theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Text ----------
export function T({ children, size = 'sm', weight, muted, color, kind = 'body', caps, style, numberOfLines, testID }: {
  children: ReactNode; size?: keyof typeof font; weight?: Weight; muted?: boolean; color?: string; kind?: FontKind; caps?: boolean;
  style?: StyleProp<TextStyle>; numberOfLines?: number; testID?: string;
}) {
  const c = useTheme();
  const w = weight ?? (kind === 'body' ? '400' : '600');
  return (
    <Text testID={testID} numberOfLines={numberOfLines}
      style={[{ color: color ?? (muted ? c.textMuted : c.text), fontSize: font[size], fontFamily: family(kind, w) },
        kind !== 'body' && { fontVariant: ['tabular-nums'] }, caps && { textTransform: 'uppercase', letterSpacing: 1 }, style]}>
      {children}
    </Text>
  );
}

// ---------- Button ----------
export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'md' | 'lg';
  icon?: IconName;
  iconColor?: string;
  disabled?: boolean;
  loading?: boolean;
  block?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}
export function Button({ label, onPress, variant = 'secondary', size = 'md', icon, iconColor, disabled, loading, block, style, testID }: ButtonProps) {
  const c = useTheme();
  const bg = { primary: c.primary, success: c.success, danger: c.danger, secondary: 'transparent', ghost: 'transparent' }[variant];
  const fg = variant === 'primary' ? c.textOnPrimary : variant === 'success' || variant === 'danger' ? onColor(bg) : c.text;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} testID={testID}
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [
        { backgroundColor: pressed && (variant === 'secondary' || variant === 'ghost') ? c.surface2 : bg, minHeight: size === 'lg' ? 56 : 48, borderRadius: radius.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, opacity: disabled ? 0.38 : pressed ? 0.85 : 1, borderWidth: variant === 'secondary' ? 1 : 0, borderColor: c.border },
        block && { alignSelf: 'stretch' }, style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={size === 'lg' ? 20 : 17} color={iconColor ?? fg} /> : null}
      <Text style={{ color: fg, fontSize: size === 'lg' ? 18 : 15.5, fontFamily: family('cond', '700'), textTransform: 'uppercase', letterSpacing: 1 }}>{label}</Text>
    </Pressable>
  );
}

// ---------- Chip (selectable option) ----------
export function Chip({ label, selected, onPress, color, disabled, small, testID, icon }: { label: string; selected?: boolean; onPress?: () => void; color?: string; disabled?: boolean; small?: boolean; testID?: string; icon?: IconName }) {
  const c = useTheme();
  const on = color ?? c.primary;
  const fg = selected ? (color ? onColor(on) : c.textOnPrimary) : c.text;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }} testID={testID}
      onPress={disabled ? undefined : onPress}
      style={{ minHeight: small ? 38 : 48, paddingHorizontal: small ? space.md : space.lg, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', backgroundColor: selected ? on : 'transparent', borderWidth: 1, borderColor: selected ? on : c.border, opacity: disabled ? 0.38 : 1 }}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: small ? 14 : 16, fontFamily: family('cond', '600'), textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }) {
  const c = useTheme();
  const map = { neutral: [c.surface2, c.textMuted], success: [c.successSoft, c.success], warning: [c.warningSoft, c.warning], danger: [c.dangerSoft, c.danger], info: [c.primarySoft, c.text] }[tone];
  return (
    <View style={{ backgroundColor: map[0], paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.sm, alignSelf: 'flex-start' }}>
      <Text style={{ color: map[1], fontSize: 12.5, fontFamily: family('cond', '700'), textTransform: 'uppercase', letterSpacing: 1 }}>{label}</Text>
    </View>
  );
}

// ---------- Card ----------
export function Card({ children, style, onPress, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  const c = useTheme();
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space.lg };
  if (onPress) return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, style, pressed && { backgroundColor: c.surface2 }]}>{children}</Pressable>;
  return <View testID={testID} style={[base, style]}>{children}</View>;
}

/** Section heading: condensed capitals followed by a hairline, like a form section. */
export function SectionLabel({ children }: { children: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.lg, marginBottom: space.sm }}>
      <Text style={{ color: c.textMuted, fontSize: 13.5, fontFamily: family('cond', '700'), textTransform: 'uppercase', letterSpacing: 1.6 }}>{children}</Text>
      <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
    </View>
  );
}

export function TeamDot({ color, size = 10 }: { color: string; size?: number }) {
  // Square kit swatch with a light edge so very dark kit colours stay visible on dark.
  return <View style={{ width: size, height: size, borderRadius: 1, backgroundColor: color, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' }} />;
}

// ---------- Field ----------
export function Field({ label, error, ...rest }: TextInputProps & { label?: string; error?: string | null }) {
  const c = useTheme();
  return (
    <View style={{ gap: 5 }}>
      {label ? <Text style={{ color: c.textMuted, fontSize: 13, fontFamily: family('cond', '700'), textTransform: 'uppercase', letterSpacing: 1.2 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.textMuted} accessibilityLabel={label}
        {...rest}
        style={[{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: error ? c.danger : c.border, backgroundColor: c.surface, color: c.text, paddingHorizontal: space.md, fontSize: font.md, fontFamily: family('body', '500') }, rest.style]}
      />
      {error ? <Text style={{ color: c.danger, fontSize: font.xs, fontFamily: family('body', '500') }}>{error}</Text> : null}
    </View>
  );
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { value: V; label: string; color?: string }[]; onChange: (v: V) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.border, borderRadius: radius.md, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const on = o.value === value;
        const bg = o.color ?? c.primary;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? bg : 'transparent', paddingHorizontal: 8, borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }}>
            <Text style={{ color: on ? (o.color ? onColor(bg) : c.textOnPrimary) : c.text, fontFamily: family('cond', '700'), fontSize: 15.5, textTransform: 'uppercase', letterSpacing: 1 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({ icon = 'albums-outline', title, body, action }: { icon?: IconName; title: string; body?: string; action?: ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: space.xxl, gap: space.sm }}>
      <Ionicons name={icon} size={34} color={c.textMuted} />
      <T size="lg" kind="cond" weight="700" caps>{title}</T>
      {body ? <T muted style={{ textAlign: 'center', maxWidth: 360 }}>{body}</T> : null}
      {action}
    </View>
  );
}

export function Notice({ text, tone = 'info', icon }: { text: string; tone?: 'info' | 'warning' | 'danger' | 'success'; icon?: IconName }) {
  const c = useTheme();
  const m = { info: [c.surface2, c.textMuted], warning: [c.warningSoft, c.warning], danger: [c.dangerSoft, c.danger], success: [c.successSoft, c.success] }[tone];
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', backgroundColor: m[0], paddingVertical: space.md, paddingHorizontal: space.md, borderRadius: radius.sm, borderLeftWidth: 3, borderLeftColor: m[1] }}>
      {icon ? <Ionicons name={icon} size={17} color={m[1]} /> : null}
      <Text style={{ color: tone === 'info' ? c.text : m[1], fontSize: font.sm, flex: 1, fontFamily: family('body', '500') }}>{text}</Text>
    </View>
  );
}

// ---------- Sheet (bottom sheet on phones, centred panel on tablets) ----------
export function Sheet({ visible, title, subtitle, onClose, children, footer, wide, scrollRef }: { visible: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; scrollRef?: Ref<React.ComponentRef<typeof ScrollView>> }) {
  const c = useTheme();
  const { width, height } = useWindowDimensions();
  const big = width >= 700;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: c.overlay, justifyContent: big ? 'center' : 'flex-end', alignItems: 'center' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ width: '100%', maxWidth: big ? (wide ? 980 : 640) : undefined, maxHeight: height * (big ? 0.92 : 0.94), backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderBottomLeftRadius: big ? radius.lg : 0, borderBottomRightRadius: big ? radius.lg : 0, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
          <View style={{ height: 3, backgroundColor: c.accent }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <View style={{ flex: 1 }}>
              <T size="xl" kind="cond" weight="700" caps>{title}</T>
              {subtitle ? <T muted>{subtitle}</T> : null}
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close sheet" hitSlop={10} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="close" size={24} color={c.text} />
            </Pressable>
          </View>
          <ScrollView ref={scrollRef} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={{ padding: space.lg, borderTopWidth: 1, borderTopColor: c.border, flexDirection: 'row', gap: space.md }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
