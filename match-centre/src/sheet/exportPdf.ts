// PDF export. Native: render the HTML to a PDF file with expo-print and hand it
// to the share sheet (email, WhatsApp, Files, a printer). Web: expo-print can
// only print the current page, so the sheet is printed from a hidden frame and
// the browser's own "Save as PDF" produces the file.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ExportResult = 'shared' | 'print-dialog';

export async function exportSheetPdf(htmlFor: (pageWidth: number) => string, fileName: string): Promise<ExportResult> {
  if (Platform.OS === 'web') {
    await printInFrame(htmlFor(794), fileName);
    return 'print-dialog';
  }
  // A4 at 72 ppi, the unit expo-print uses for page size.
  const { uri } = await Print.printToFileAsync({ html: htmlFor(595), width: 595, height: 842 });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: fileName });
  return 'shared';
}

function printInFrame(html: string, fileName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    const prevTitle = document.title;
    const cleanup = () => { document.title = prevTitle; frame.remove(); };
    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) { cleanup(); reject(new Error('Could not open the print preview.')); return; }
      document.title = fileName; // browsers suggest this as the PDF file name
      win.addEventListener('afterprint', cleanup, { once: true });
      win.focus();
      win.print();
      setTimeout(cleanup, 120000); // safety net if afterprint never fires
      resolve();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
