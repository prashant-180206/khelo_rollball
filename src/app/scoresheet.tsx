import { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, View, type LayoutChangeEvent } from 'react-native';

import { ScreenShell } from '@/components/ui/screen-shell';
import { ScoresheetSidebar } from '@/components/scoresheet/scoresheet-sidebar';
import { ScoresheetToolbar } from '@/components/scoresheet/scoresheet-toolbar';
import { SheetCanvas } from '@/components/scoresheet/sheet-canvas';
import {
  SHEET_WIDTH,
  ScoresheetPageOne,
  ScoresheetPageTwo,
} from '@/components/scoresheet/paper-document';
import { scoresheetSignOffs } from '@/lib/scoresheet-data';
import { downloadScoresheetPdf, printScoresheet } from '@/lib/scoresheet-pdf';

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.5;
const ZOOM_STEP = 0.1;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export default function ScoresheetScreen() {
  const [signedIds, setSignedIds] = useState<string[]>(() =>
    scoresheetSignOffs.filter((item) => item.initiallySigned).map((item) => item.id),
  );
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState<'print' | 'pdf' | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [manualZoom, setManualZoom] = useState<number | null>(null);

  const fitScale = Math.min(
    1,
    Math.max(MIN_ZOOM, canvasWidth > 0 ? (canvasWidth - 8) / SHEET_WIDTH : 1),
  );
  const zoom = manualZoom ?? fitScale;
  const signedCount = scoresheetSignOffs.filter((item) => signedIds.includes(item.id)).length;
  const allSigned = signedCount === scoresheetSignOffs.length;

  const handleCanvasLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setCanvasWidth((current) => (Math.abs(current - width) > 1 ? width : current));
  }, []);

  const handleSign = useCallback((id: string) => {
    setSignedIds((current) => (current.includes(id) ? current : [...current, id]));
  }, []);

  const handleVerify = useCallback(() => {
    if (allSigned) setLocked(true);
  }, [allSigned]);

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
      await printScoresheet({ signedIds, locked });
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
      await downloadScoresheetPdf({ signedIds, locked });
    } catch (error) {
      showError('Unable to generate PDF', error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScreenShell tone="light" maxWidth={1680} contentClassName="pb-16">
      <View className="gap-4">
        <ScoresheetToolbar
          zoom={zoom}
          busy={busy}
          locked={locked}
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
                  <ScoresheetPageOne signedIds={signedIds} locked={locked} />
                </SheetCanvas>
                <SheetCanvas scale={zoom}>
                  <ScoresheetPageTwo />
                </SheetCanvas>
              </View>
            </ScrollView>
          </View>

          <View className="w-full xl:w-[320px]">
            <ScoresheetSidebar
              signedIds={signedIds}
              locked={locked}
              onSign={handleSign}
              onVerify={handleVerify}
            />
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
