// Building blocks for the paper scoresheet. Everything here is drawn at A4
// proportions (794 px wide) in print colours, whatever the app theme is.
import React, { type ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SIGN_ROLES, type MatchState } from '../engine';
import { family, paper } from '../ui/theme';
import { InkView } from './ink';

export const PAGE_W = 794;
export const PAGE_MIN_H = 1123;
export const MARGIN = 34;

/** Printed text (the form itself). */
export function Print({ children, size = 12.5, weight = '500', style, caps, color }: { children: ReactNode; size?: number; weight?: '400' | '500' | '600' | '700' | '800'; style?: StyleProp<TextStyle>; caps?: boolean; color?: string }) {
  return <Text style={[{ fontFamily: family('body', weight), fontSize: size, color: color ?? paper.ink }, caps && { textTransform: 'uppercase', letterSpacing: 0.8 }, style]}>{children}</Text>;
}

/** Filled-in entry (typed ink). */
export function Entry({ children, size = 12.5, style, color }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle>; color?: string }) {
  return <Text numberOfLines={1} style={[{ fontFamily: family('mono', '500'), fontSize: size, color: color ?? paper.ink }, style]}>{children}</Text>;
}

/** "Label : ______" line with the value written on the rule. */
export function Ln({ label, value, flex, width, style, align = 'left', valueSize }: { label: string; value?: ReactNode; flex?: number; width?: number; style?: StyleProp<ViewStyle>; align?: 'left' | 'center'; valueSize?: number }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', flex, width }, style]}>
      <Print>{label}</Print>
      <View style={{ flex: 1, borderBottomWidth: 1, borderBottomColor: paper.rule, minHeight: 20, marginLeft: 5, paddingHorizontal: 4, justifyContent: 'flex-end', alignItems: align === 'center' ? 'center' : 'flex-start' }}>
        {typeof value === 'string' || typeof value === 'number' ? <Entry size={valueSize}>{value}</Entry> : value}
      </View>
    </View>
  );
}

/** One boxed cell of a ruled table. */
export function Cell({ w, flex, children, head, left, last, bg, style }: { w?: number; flex?: number; children?: ReactNode; head?: boolean; left?: boolean; last?: boolean; bg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: w, flex, borderRightWidth: last ? 0 : 1, borderRightColor: head ? paper.rule : paper.hair, justifyContent: 'center', alignItems: left ? 'flex-start' : 'center', paddingHorizontal: 3, backgroundColor: bg, minHeight: head ? 32 : 21 }, style]}>
      {children}
    </View>
  );
}

/** Role -> display name of the person who signs. */
export function signerName(S: MatchState, key: string): string {
  const s = S.setup; if (!s) return '';
  const o = s.officials;
  const cap = (t: 'A' | 'B') => s.teams[t].players.find(p => p.captain)?.name ?? '';
  const map: Record<string, string> = { capA: cap('A'), capB: cap('B'), table1: o.scorer, table2: o.timekeeper, ref1: o.ref1, ref2: o.ref2, line1: o.line1, line2: o.line2, comm: o.commissioner };
  if (key === 'remarks') return S.sign.remarks?.name ?? ''; // whoever makes the remark, typed when signing
  return map[key] ?? '';
}
export const roleLabel = (key: string) => key === 'remarks' ? 'Remarks / protest' : SIGN_ROLES.find(r => r[0] === key)?.[1] ?? key;

/** A signature line: shows the ink when signed, or an invitation to sign. */
export function SigLine({ S, role, onSign, locked, width, label }: { S: MatchState; role: string; onSign: (role: string) => void; locked: boolean; width?: number; label?: string }) {
  const sig = S.sign[role];
  const name = signerName(S, role);
  const can = !locked && (role === 'remarks' ? !!S.remarks : !!name);
  return (
    <Pressable testID={`sign-${role}`} accessibilityRole="button" accessibilityLabel={`${sig ? 'Signed' : 'Sign'}: ${roleLabel(role)} ${name}`} disabled={!can}
      onPress={() => onSign(role)}
      style={{ width, flex: width ? undefined : 1, flexDirection: 'row', alignItems: 'flex-end', minHeight: 40, borderBottomWidth: 1, borderBottomColor: paper.rule, paddingBottom: 2, gap: 6 }}>
      {label ? <Print style={{ alignSelf: 'flex-end', marginBottom: 3 }}>{label}</Print> : null}
      <View style={{ width: 96, height: 34, justifyContent: 'center' }}>
        {sig?.sig ? <InkView sig={sig.sig} width={96} height={34} /> : !sig && can ? (
          <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: paper.hair, height: 26, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: family('cond', '600'), fontSize: 11, color: paper.faint, letterSpacing: 1 }}>TAP TO SIGN</Text></View>
        ) : null}
      </View>
      <View style={{ flex: 1, marginBottom: 2 }}><Entry size={11}>{name}</Entry></View>
    </Pressable>
  );
}

/** Page frame: warm paper, thin edge, soft shadow. */
export function PaperPage({ children }: { children: ReactNode }) {
  return (
    <View style={{ width: PAGE_W, minHeight: PAGE_MIN_H, backgroundColor: paper.sheet, paddingHorizontal: MARGIN, paddingTop: 30, paddingBottom: 26, borderWidth: 1, borderColor: '#D9D5C6', boxShadow: '0 2px 14px rgba(0,0,0,0.35)' }}>
      {children}
    </View>
  );
}

export function PageFoot({ left, right }: { left: string; right: string }) {
  return (
    <View style={{ marginTop: 'auto', paddingTop: 12 }}>
      <View style={{ borderTopWidth: 2, borderTopColor: paper.rule, borderBottomWidth: 0, marginBottom: 4 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Print size={9.5} color={paper.faint}>{left}</Print>
        <Print size={9.5} color={paper.faint}>{right}</Print>
      </View>
    </View>
  );
}
