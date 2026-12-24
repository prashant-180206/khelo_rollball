// The official scoresheet, drawn as the association's paper form and filled in
// from the match log. Officials sign on the sheet itself; once every assigned
// official has signed and the checks pass, the commissioner verifies and locks it.
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { REMARKS_MAX, SIGN_ROLES, hash, type SignatureInk } from '../../../engine';
import { tname } from '../../../lib/matchHelpers';
import { Page1 } from '../../../sheet/Page1';
import { Page2 } from '../../../sheet/Page2';
import { exportSheetPdf } from '../../../sheet/exportPdf';
import { sheetFileName, sheetHtml, unsignedRoles } from '../../../sheet/html';
import { SignatureSheet } from '../../../sheet/ink';
import { PAGE_W, roleLabel, signerName } from '../../../sheet/shared';
import { useAuth } from '../../../store/auth';
import { useMatch } from '../../../store/match';
import { Badge, Button, Card, T, Field } from '../../../ui/kit';
import { Confirm } from '../../../ui/Confirm';
import { NeedSetup } from '../../../ui/NeedSetup';
import { radius, space, useTheme } from '../../../ui/theme';

/** One A4 page, scaled to the screen. The page is laid out at 794 px and shrunk with a transform. */
function ScaledPage({ scale, children }: { scale: number; children: ReactNode }) {
  const [h, setH] = useState(1123);
  return (
    <View style={{ width: PAGE_W * scale, height: h * scale }}>
      <View onLayout={e => setH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, top: 0, width: PAGE_W, transform: [{ scale }], transformOrigin: 'top left' }}>
        {children}
      </View>
    </View>
  );
}

function Check({ ok, title, detail }: { ok: boolean; title: string; detail?: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 30 }}>
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={ok ? c.success : c.textMuted} />
      <T style={{ flex: 1 }} color={ok ? c.text : c.textMuted}>{title}</T>
      {detail ? <T size="xs" kind="mono" weight="500" muted>{detail}</T> : null}
    </View>
  );
}

function Zoom({ zoom, base, fit, set }: { zoom: number | null; base: number; fit: number; set: (z: number | null) => void }) {
  const c = useTheme();
  const cur = zoom ?? base;
  const btn = (icon: 'remove' | 'add', d: number, label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => set(Math.max(0.35, Math.min(1.6, Math.round((cur + d) * 20) / 20)))} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={20} color={c.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.border, borderRadius: radius.md }}>
      {btn('remove', -0.1, 'Zoom out')}
      <Pressable accessibilityRole="button" accessibilityLabel="Fit to width" onPress={() => set(Math.abs(cur - fit) < 0.01 ? null : Math.round(fit * 100) / 100)} style={{ minWidth: 56, height: 40, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: c.border }}>
        <T kind="mono" weight="500" size="xs">{Math.round(cur * 100)}%</T>
      </Pressable>
      {btn('add', 0.1, 'Zoom in')}
    </View>
  );
}

function ScoresheetBody() {
  const { S, D, dispatch } = useMatch();
  const { width: winW } = useWindowDimensions();
  const setup = S.setup!;
  const [zoom, setZoom] = useState<number | null>(null);
  const [areaW, setAreaW] = useState(0);
  const [signRole, setSignRole] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'verify' | 'unlock' | null>(null);
  const [exporting, setExporting] = useState(false);
  const role = useAuth(a => a.user?.role);
  const canUnlock = role === 'admin' || role === 'superuser'; // the server enforces this too

  const wide = winW >= 1100;
  const avail = Math.max(280, areaW - 8);
  const fit = Math.min(1.25, avail / PAGE_W);
  // on a phone the whole page would be unreadably small: open at a legible size and scroll sideways
  const base = Math.max(fit, 0.7);
  const scale = zoom ?? base;

  // the draft follows the saved remarks, including ones saved on another device
  const [remarks, setRemarks] = useState(S.remarks);
  const [savedRemarks, setSavedRemarks] = useState(S.remarks);
  if (S.remarks !== savedRemarks) { setSavedRemarks(S.remarks); setRemarks(S.remarks); }

  const code = useMemo(() => `RB-${String(setup.matchNo || '0').replace(/\W/g, '')}-${hash(JSON.stringify([setup.matchNo, S.events.filter(e => !e.voided && e.type !== 'SYS').map(e => [e.type, e.team, e.jersey, e.mt, e.color, e.kind, e.how, e.result, e.miss, e.in, e.out]), ...(S.remarks ? [S.remarks] : [])]))}`, [setup.matchNo, S.events, S.remarks]);

  const needed = SIGN_ROLES.filter(([k]) => signerName(S, k));
  const signed = needed.filter(([k]) => S.sign[k]);
  const checks = [
    { ok: S.status === 'final', title: 'Match completed', detail: S.status === 'final' ? 'Full time' : 'In play' },
    { ok: D.goals.A.length === D.score.A && D.goals.B.length === D.score.B, title: 'Goals reconcile with the score', detail: `${D.score.A}–${D.score.B}` },
    { ok: !S.timeout, title: 'No time-out running' },
    { ok: needed.length > 0 && signed.length === needed.length, title: 'Signatures collected', detail: `${signed.length} of ${needed.length}` },
  ];
  const ready = checks.every(x => x.ok);
  const locked = !!S.verified;

  const exportPdf = async () => {
    setExporting(true);
    try {
      const sheetId = locked ? S.verified!.code : code;
      const r = await exportSheetPdf(w => sheetHtml(S, D, sheetId, w), sheetFileName(S));
      const open = unsignedRoles(S);
      useMatch.getState().notify(r === 'print-dialog'
        ? `In the print dialog choose "Save as PDF".${locked ? '' : ' This copy is marked DRAFT.'}`
        : locked ? 'Scoresheet PDF ready to share.' : `Draft scoresheet PDF ready (${open.length ? open.length + ' signatures missing' : 'not yet verified'}).`);
    } catch (e) {
      useMatch.getState().notify(`Could not create the PDF: ${e instanceof Error ? e.message : 'unknown error'}`, { level: 'danger' });
    } finally { setExporting(false); }
  };

  const panel = (
    <Card style={{ gap: space.sm, width: wide ? 320 : undefined }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T kind="cond" weight="700" caps size="lg" style={{ flex: 1 }}>Verification</T>
        {locked ? <Badge tone="success" label="Verified" /> : S.status === 'final' ? <Badge tone="warning" label="Awaiting sign-off" /> : <Badge label="Live draft" />}
      </View>
      {locked ? <T muted>{`Verified by ${S.verified!.by} · ${new Date(S.verified!.ts).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}. Scoring is locked on every device.`}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg }}>
        {checks.map(x => <View key={x.title} style={{ width: wide ? '100%' : '47%', flexGrow: 1 }}><Check {...x} /></View>)}
      </View>
      {!locked && signed.length < needed.length ? <T size="xs" muted>Tap a signature line on the sheet to sign. Missing: {needed.filter(([k]) => !S.sign[k]).map(([k]) => roleLabel(k).replace(/ \(.*\)/, '')).join(', ')}.</T> : null}
      {!locked ? (
        <View style={{ gap: space.sm }}>
          <Field label="Remarks / protest (optional)" value={remarks} onChangeText={setRemarks} maxLength={REMARKS_MAX} multiline testID="remarks" />
          {remarks.trim() !== S.remarks ? <Button label="Save remarks" testID="remarks-save" onPress={() => { dispatch({ type: 'REMARKS', text: remarks }); setRemarks(remarks.trim()); }} /> : null}
        </View>
      ) : null}
      {locked ? (
        canUnlock ? <Button label="Unlock for correction" icon="lock-open-outline" onPress={() => setConfirm('unlock')} testID="unlock" />
          : <T size="xs" muted>An admin can unlock this sheet for a correction.</T>
      ) : (
        <Button label="Verify and lock" icon="lock-closed" variant="primary" size="lg" disabled={!ready} onPress={() => setConfirm('verify')} testID="verify" />
      )}
      {!locked && !ready ? <T size="xs" muted>Available once the match is complete and every assigned official has signed.</T> : null}
    </Card>
  );

  const pages = (
    <View style={{ flex: 1, minWidth: 0 }} onLayout={e => setAreaW(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 160 }}>
          <T size="xs" kind="cond" weight="600" caps muted style={{ letterSpacing: 1.4 }}>Sheet ID</T>
          <T kind="mono" weight="500" testID="sheet-code">{locked ? S.verified!.code : code}</T>
        </View>
        <Button label={exporting ? 'Preparing…' : 'PDF'} icon="download-outline" disabled={exporting} onPress={() => void exportPdf()} testID="export-pdf" />
        <Zoom zoom={zoom} base={base} fit={fit} set={setZoom} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={scale * PAGE_W > avail} contentContainerStyle={{ flexGrow: 1, justifyContent: scale * PAGE_W > avail ? 'flex-start' : 'center' }}>
        <View style={{ gap: space.lg, paddingBottom: space.lg }}>
          <ScaledPage scale={scale}><Page1 S={S} D={D} code={locked ? S.verified!.code : code} onSign={setSignRole} locked={locked} /></ScaledPage>
          <ScaledPage scale={scale}><Page2 S={S} D={D} code={locked ? S.verified!.code : code} /></ScaledPage>
        </View>
      </ScrollView>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: space.md, paddingBottom: 100, alignItems: 'center' }} testID="scoresheet-screen">
      <View style={{ width: '100%', maxWidth: wide ? 1240 : 900, gap: space.md, flexDirection: wide ? 'row-reverse' : 'column', alignItems: wide ? 'flex-start' : 'stretch' }}>
        {panel}
        {pages}
      </View>

      <SignatureSheet role={signRole} roleLabel={signRole ? roleLabel(signRole) : ''} name={signRole ? signerName(S, signRole) : ''}
        onCancel={() => setSignRole(null)}
        onSave={(name: string, sig: SignatureInk) => { if (signRole) dispatch({ type: 'SIGN', role: signRole, name, sig }); setSignRole(null); }} />

      <Confirm visible={confirm === 'verify'} title="Verify and lock the scoresheet?" body={`Final result ${tname(setup, 'A')} ${D.score.A}–${D.score.B} ${tname(setup, 'B')}${D.gg ? ' (Grand Goal)' : ''}. Scoring will be locked on every connected device. An admin can unlock it for a correction.`} confirmLabel="Verify and lock"
        onCancel={() => setConfirm(null)} onConfirm={() => { dispatch({ type: 'VERIFY', by_name: setup.officials.commissioner || 'Match commissioner', code }); setConfirm(null); }} />
      <Confirm visible={confirm === 'unlock'} title="Unlock for correction?" body="The scoresheet goes back to draft and must be verified again. Existing signatures are kept." confirmLabel="Unlock" tone="danger"
        onCancel={() => setConfirm(null)} onConfirm={() => { dispatch({ type: 'UNLOCK' }); setConfirm(null); }} />
    </ScrollView>
  );
}

export default function Scoresheet() {
  return <NeedSetup><ScoresheetBody /></NeedSetup>;
}
