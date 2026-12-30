import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { AuthRequired } from '@/components/auth/auth-required';
import { Notice } from '@/components/ui/notice';
import { ScreenShell } from '@/components/ui/screen-shell';
import { ScoresheetSidebar } from '@/components/scoresheet/scoresheet-sidebar';
import { ScoresheetToolbar } from '@/components/scoresheet/scoresheet-toolbar';
import { SheetCanvas } from '@/components/scoresheet/sheet-canvas';
import {
  SHEET_WIDTH,
  ScoresheetPageOne,
  ScoresheetPageTwo,
} from '@/components/scoresheet/paper-document';
import { downloadScoresheetPdf, printScoresheet } from '@/lib/scoresheet-pdf';
import { getGetScoresheetQueryKey, useUpdateSignoff, useVerifyScoresheet } from '@/api/generated/endpoints';
import { useAuth } from '@/context/auth-context';
import { useActiveScoresheet } from '@/hooks/use-active-scoresheet';

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.5;
const ZOOM_STEP = 0.1;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export default function ScoresheetScreen() {
  const { user } = useAuth();
  const { match, sheet, data, isLoading, error } = useActiveScoresheet();
  const queryClient = useQueryClient();
  const updateSignoff = useUpdateSignoff();
  const verifyScoresheet = useVerifyScoresheet();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'print' | 'pdf' | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [manualZoom, setManualZoom] = useState<number | null>(null);

  const fitScale = Math.min(
    1,
    Math.max(MIN_ZOOM, canvasWidth > 0 ? (canvasWidth - 8) / SHEET_WIDTH : 1),
  );
  const zoom = manualZoom ?? fitScale;
  const signedIds = data?.signoffs.filter((item) => item.initiallySigned).map((item) => item.id) ?? [];
  const locked = sheet?.status === 'VerifiedLocked';
  const invalidateSheet = useCallback(() => {
    if (match) void queryClient.invalidateQueries({ queryKey: getGetScoresheetQueryKey(match.id) });
  }, [match, queryClient]);

  const handleCanvasLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setCanvasWidth((current) => (Math.abs(current - width) > 1 ? width : current));
  }, []);

  const handleSign = useCallback(async (id: string) => {
    if (!match || !user) return;
    try {
      await updateSignoff.mutateAsync({
        matchId: match.id,
        signoffId: id,
        data: { is_signed: true, signer_name: user.name },
      });
      invalidateSheet();
      setNotice('Sign-off saved.');
    } catch (requestError) {
      setNotice(errorMessage(requestError));
    }
  }, [invalidateSheet, match, updateSignoff, user]);

  const handleVerify = useCallback(async () => {
    if (!match || !data || !data.signoffs.length || signedIds.length !== data.signoffs.length) return;
    try {
      await verifyScoresheet.mutateAsync({ matchId: match.id });
      invalidateSheet();
      setNotice('Scoresheet verified and locked.');
    } catch (requestError) {
      setNotice(errorMessage(requestError));
    }
  }, [data, invalidateSheet, match, signedIds.length, verifyScoresheet]);

  const zoomBy = (direction: 1 | -1) => {
    const base = manualZoom ?? fitScale;
    const next =
      Math.round(
        Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, base + direction * ZOOM_STEP)) * 100,
      ) / 100;
    setManualZoom(next);
  };

  const showError = (title: string, error: unknown) => {
    const message = errorMessage(error);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handlePrint = async () => {
    if (busy) return;
    setBusy('print');
    try {
      if (!data) return;
      await printScoresheet({ data, signedIds, locked });
    } catch (error) {
      showError('Unable to print scoresheet', error);
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (busy) return;
    setBusy('pdf');
    try {
      if (!data) return;
      await downloadScoresheetPdf({ data, signedIds, locked });
    } catch (error) {
      showError('Unable to generate PDF', error);
    } finally {
      setBusy(null);
    }
  };

  if (!user) return <AuthRequired title="Sign in to open the official scoresheet" />;

  if (error || !data) {
    return (
      <ScreenShell tone="light">
        <Notice
          tone={error ? 'danger' : 'info'}
          title={error ? 'Could not load scoresheet data' : isLoading ? 'Loading scoresheet' : 'No match available'}
          message={
            error instanceof Error
              ? error.message
              : isLoading
                ? 'Scoresheet details will appear when the API responds.'
                : 'Create or schedule a match before opening the scoresheet.'
          }
        />
      </ScreenShell>
    );
  }

  return (
    <ScreenShell tone="light" maxWidth={1680} contentClassName="pb-16">
      <View className="gap-4">
        {notice ? <Notice tone="info" message={notice} /> : null}
        <ScoresheetToolbar
          zoom={zoom}
          busy={busy}
          locked={locked}
          data={data}
          onZoomIn={() => zoomBy(1)}
          onZoomOut={() => zoomBy(-1)}
          onResetZoom={() => setManualZoom(null)}
          onPrint={handlePrint}
          onDownloadPdf={handleDownloadPdf}
        />

        <View className="flex-col gap-4 xl:flex-row xl:items-start">
          <View className="w-full xl:w-auto xl:flex-1" onLayout={handleCanvasLayout}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={zoom > fitScale + 0.01}
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            >
              <View className="gap-5 py-2">
                <SheetCanvas scale={zoom}>
                  <ScoresheetPageOne data={data} signedIds={signedIds} locked={locked} />
                </SheetCanvas>
                <SheetCanvas scale={zoom}>
                  <ScoresheetPageTwo data={data} />
                </SheetCanvas>
              </View>
            </ScrollView>
          </View>

          <View className="w-full xl:w-[320px]">
            <ScoresheetSidebar
              signedIds={signedIds}
              locked={locked}
              data={data}
              onSign={handleSign}
              onVerify={handleVerify}
            />
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
